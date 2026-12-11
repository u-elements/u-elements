import {
	afterRender,
	ariaNotify,
	attachStyle,
	attr,
	declarativeShadowRoot,
	escCSS,
	getFocused,
	getRoot,
	getText,
	off,
	on,
	onMutation,
	prop,
	srText,
	tag,
	UHTMLElement,
} from "../utils";
import { UHTMLListboxElement } from "./u-listbox"; // NOTE: Circular, as u-listbox.ts imports this file too. Only use it inside functions, never at the top level, and keep u-listbox.ts as the only entry, as it defines both elements once both classes exist
import {
	ACTIVE,
	ACTIVEDESCENDANT,
	EVENT_SYNC,
	getActiveDescendant,
	isButton,
	isInput,
	isTouch,
	setActiveDescendant,
	setFocus,
} from "./utils";

declare global {
	interface HTMLElementTagNameMap {
		"u-listboxcontent": UHTMLListboxContentElement;
	}
}

const ARR = Array.prototype;
const CHECKED = "li > label input:checked:not([disabled])" as "input"; // A disabled option is not selected, as it is not submitted with the form either. By attribute, as a disabled <fieldset> around does not count
const EVENTS_SELF = "click focus blur keydown mousedown";
const SLOT = "selected";
const SR_ANNOUNCE = "--sr-announce"; // Set on the slots for the item becoming active to announce, as slotted items inherit from their slot, so style is never written in the light DOM
const SR_COUNT = `content: attr(data-count) ' ' var(--sr-selected, "selected")`; // Fallbacks instead of declarations on :host, so translations can be set once on :root
const X = 'var(--x, "\\00D7")';

export const UHTMLListboxContentStyle = `
:host(:not([hidden])) { display: inline-flex; flex-wrap: wrap; gap: .5ch }
::slotted([role="option"])::before { content: '' / var(${SR_ANNOUNCE}) }
:host([data-count])::before { ${SR_COUNT} }
:host([data-count][data-bridge])::before { ${SR_COUNT} / var(--sr-found, "Navigate left to find") ' ' attr(data-count) ' ' var(--sr-selected, "selected") }
::slotted([role="option"]) { cursor: pointer; display: inline-block }
::slotted([role="option"])::after { padding-inline: .5ch; content: ${X}; content: ${X} / ', ' var(--sr-remove, 'Press to remove') }
:host([aria-readonly="true"]) ::slotted([role="option"]) { cursor: auto }
:host([aria-readonly="true"]) ::slotted([role="option"])::after { content: none }`;

export const UHTMLListboxContentShadowRoot = declarativeShadowRoot(
	UHTMLListboxContentStyle,
);

/**
 * The `<u-listboxcontent>` HTML element displays what is selected in the related `<u-listbox>`.
 * Inside a `<button>` it displays the selected option, or the number of selected options. Elsewhere it displays each selected checkbox as a removable item, and a selected radio as its content only.
 * Its own content is displayed while nothing is selected, and without a `<u-listbox>` its children are the items.
 * [MDN Reference](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/selectedcontent)
 */
export class UHTMLListboxContentElement extends UHTMLElement {
	_announce?: ReturnType<typeof setTimeout>;
	_button?: HTMLButtonElement | null;
	_root?: Document | ShadowRoot;
	_consumer: HTMLSlotElement;
	_selected: HTMLSlotElement;
	_unmutate?: ReturnType<typeof onMutation>;

	constructor() {
		super();
		const shadow = attachStyle(this, UHTMLListboxContentStyle);
		this._consumer = shadow.querySelector("slot") as HTMLSlotElement;
		this._selected = shadow.appendChild(tag("slot", { name: SLOT }));
	}
	connectedCallback() {
		this._root = getRoot(this);
		this._button = this.closest("button");
		this._unmutate = onMutation(this, render, { childList: true }); // Renders now, before observing, and when the consumer or a framework changes the children
		on(this._root, EVENT_SYNC, this, true);
		on(this, EVENTS_SELF, this, true);
		afterRender(() => this._root && render(this)); // Once more, as the trigger directly after it can be connected after it, i.e. by a framework inserting one node at a time, while its <u-listbox> is already rendered and syncs no more
	}
	disconnectedCallback() {
		const active = this.querySelector(`:scope > [${ACTIVE}]`);
		const css = `[${ACTIVEDESCENDANT}="${escCSS(active?.id)}"]`;
		if (active?.id)
			// The host can not be found anymore, as the element has no siblings once removed
			for (const el of this._root?.querySelectorAll(css) || [])
				setActiveDescendant(el, null);
		if (active) attr(active, ACTIVE, null);
		if (this._root) off(this._root, EVENT_SYNC, this, true);
		off(this, EVENTS_SELF, this, true);
		clearTimeout(this._announce);
		this._unmutate?.();
		this._unmutate = this._announce = this._root = this._button = undefined;
	}
	handleEvent(e: Event) {
		if (e.defaultPrevented) return;
		if (e.type === "blur") setTimeout(onBlur, 0, this);
		if (e.type === "click") onClick(this, e as MouseEvent);
		if (e.type === "focus") onFocus(this, e);
		if (e.type === "keydown") onKeyDown(this, e as KeyboardEvent);
		if (e.type === "mousedown") onMouseDown(this, e as MouseEvent);
		if (e.type === EVENT_SYNC && isLinked(e.target, this)) render(this); // Also what depends on the host, as a trigger can be rendered after the element
	}
}

/**
 * The <u-listboxcontent> shows what is selected in the <u-listbox>: it is inside the <button popovertarget> of the <u-listbox>,
 * or directly before that button or the input filtering it. Here and not in utils.ts, as it checks both classes
 */
export const isLinked = (
	listbox: unknown,
	content: unknown,
): content is UHTMLListboxContentElement => {
	if (!(listbox instanceof UHTMLListboxElement)) return false;
	if (!(content instanceof UHTMLListboxContentElement)) return false;
	const button = content._button;
	const trigger = button || content.nextElementSibling;
	return isButton(listbox, trigger) || (!button && isInput(listbox, trigger));
};

/**
 * A key on the trigger directly after the element, given by <u-listbox> before it handles the key itself, once it has checked they are linked.
 * Returns true when the key is handled, so <u-listbox> leaves it alone
 */
export const onTriggerKey = (
	me: UHTMLListboxContentElement,
	e: KeyboardEvent,
) => onKey(me, e, e.target as HTMLElement);

const renderItems = (me: UHTMLListboxContentElement) => {
	const listbox = getListbox(me);
	const button = me._button;
	const bridge =
		button?.previousElementSibling instanceof UHTMLListboxContentElement;
	const checked = listbox?.querySelectorAll(CHECKED) || [];
	const count = checked.length;
	const show = !button || (!bridge && count === 1);
	const read = !button && ARR.some.call(checked, (el) => el.type === "radio");

	attr(me, "aria-readonly", read ? "true" : null); // On the listbox, as an option can not be read only. A radio can not be unchecked by a click
	attr(me, "data-bridge", bridge ? "" : null);
	attr(me, "data-count", !show && count ? `${count}` : null);
	prop(me._selected, "hidden", !count);
	prop(me._consumer, "hidden", !!count);

	const prev = me._selected.assignedElements();
	const next = show ? Array.from(checked, (el) => getData(el, !button)) : [];
	const items = next.map((data) => {
		const index = prev.findIndex(
			(el) => attr(el, "value") === attr(data, "value"),
		);
		if (index === -1) return data;
		const [el] = prev.splice(index, 1); // Keep the item with the same value, so it stays active
		if (el.innerHTML !== data.innerHTML) el.replaceChildren(...data.childNodes); // Follow the content of the option
		return el;
	});
	let after: Element | null = null;

	for (const el of prev) el.remove(); // No longer selected
	for (const el of items.reverse()) {
		if (el.parentNode !== me || el.nextElementSibling !== after)
			me.insertBefore(el, after); // Only when new or out of order
		after = el;
	}
};

const render = (me: UHTMLListboxContentElement, r?: MutationRecord[]) => {
	const host = getHost(me);
	const active = host && getActive(me, host); // Before rendering, as an item it renders away is handled right away, before <u-listbox> renders again and finds the host pointing to nothing
	const items = active ? getItems(me) : [];

	renderItems(me); // First, so what follows sees what is rendered. Also when the children change, as a framework can replace every child when it writes its own text, i.e. React and Vue with a single text child. Changes nothing when nothing is missing
	const button = me._button;
	const self = host === me;
	const label = !button && (attr(me, "aria-label") || srText(me, "selected"));
	const shown = self && me.contains(getFocused(me)); // Shown while it has focus, so focus is not lost after its last item was removed

	attr(me, "tabindex", self ? "0" : null); // Not -1, as Tab from a focused shadow host with -1 inside another shadow root goes back to the start of that root in Chromium and WebKit
	prop(me, "ariaLabel", label || null);
	prop(me, "ariaOrientation", button ? null : "horizontal");
	prop(me, "hidden", !(button || shown || me.childElementCount));
	prop(me, "role", button ? null : "listbox");

	if (!host) return; // Inside a button
	for (const child of me.children) setItem(child);

	// The active item was rendered away
	if (active) {
		if (active.parentNode === me) return; // Still there
		const at = items.indexOf(active);
		const near = [...items.slice(0, at).reverse(), ...items.slice(at + 1)].find(
			(el) => el.parentNode === me,
		);
		return onRemoved(me, host, active, near);
	}

	// The active item was removed by the consumer
	const id = attr(host, ACTIVEDESCENDANT);
	const record = id ? r?.find((r) => findId(r.removedNodes, id)) : undefined;
	const prev = record && (findId(record.removedNodes, id) as Element);
	if (prev && prev.parentNode !== me)
		onRemoved(me, host, prev, getNear(-1, record) || getNear(1, record));
};

// The previous item becomes active, else the next item, else none. An item with the same value stays active
const onRemoved = (
	me: UHTMLListboxContentElement,
	host: HTMLElement,
	prev: Element,
	near?: Element | null,
) => {
	const focus = getFocused(me);
	const lost = !focus || focus === document.body || !focus.isConnected; // Chromium moves focus to <body>, while Firefox and WebKit do not blur an element that is removed
	if (focus !== host && (lost || me.contains(focus))) {
		prop(me, "hidden", false); // Its own host can be hidden by now, without items and focus
		setFocus(host); // The item had focus, i.e. from a screen reader
	}

	const value = getValue(prev);
	const move = ARR.find.call(me.children, (el) => getValue(el) === value); // So a new element for the same value stays active
	if (move) return setActive(me, host, move);

	const item = near?.parentNode === me ? near : null;
	const text = `${srText(me, "removed", "Removed")} ${getText(prev).replace(/\s+/g, " ")}`;

	if (item) {
		clearTimeout(me._announce);
		me._announce = setTimeout(announce, 300, me);
		announce(me, `'${text.replace(/[\\']/g, "\\$&")}, '`); // Before it is active, so the item announces it through its ::before. Backslash and quote escaped, as either would end the CSS string
		return setActive(me, host, item);
	}
	setActiveDescendant(host, null);
	ariaNotify(text); // Nothing to announce it through. Assertive, so the screen reader announcing the host again does not cut it off
};

// The item getting focus becomes active, and focus on its own host makes the first item active.
// Also prepares the live region, as a screen reader can miss text written to a live region it has not seen yet
const onFocus = (me: UHTMLListboxContentElement, e: Event) => {
	const host = getHost(me);
	if (!host) return;
	const el = e.target as Node;
	const items = getItems(me);
	ariaNotify();
	if (el !== me) {
		const item = items.find((i) => i.contains(el));
		return setActive(me, host, item);
	}
	if (!getActive(me, host)) setActive(me, host, items[0]);
};

// No active item when focus has left the host and the items
const onBlur = (me: UHTMLListboxContentElement) => {
	const host = getHost(me);
	const focus = getFocused(me);
	if (!host || focus === host || me.contains(focus)) return;
	if (getActive(me, host)) setActive(me, host, null);
	if (host === me) render(me); // Hidden without items, once focus leaves
};

// Focus stays on the host, and the item pressed becomes active
const onMouseDown = (me: UHTMLListboxContentElement, e: MouseEvent) => {
	const host = getHost(me);
	if (!host) return; // Never prevent inside button
	const item = getItems(me).find((item) => item.contains(e.target as Node));
	e.preventDefault();
	if (isTouch()) return; // No focus by touch, as focus on an <input> opens the virtual keyboard. The click still removes the item
	if (getFocused(me) !== host) setFocus(host);
	if (item) setActive(me, host, item);
};

const onClick = (me: UHTMLListboxContentElement, e: MouseEvent) => {
	if (me._button) return; // Never prevent inside button
	if (me.closest("label")) e.preventDefault(); // Prevent clicks if inside <label>
	const item = getItems(me).find((item) => item.contains(e.target as Node));
	if (item?.slot !== SLOT || attr(me, "aria-readonly")) return; // The item of the consumer is removed by the consumer, and the copy of a radio never
	const checked = getListbox(me)?.querySelectorAll(CHECKED) || [];
	const value = attr(item, "value");
	ARR.find.call(checked, (el) => getValue(el) === value)?.click(); // The option decides
};

// Keys on its own host, or on an item that got focus anyway, i.e. from a screen reader
const onKeyDown = (me: UHTMLListboxContentElement, e: KeyboardEvent) => {
	const { altKey: a, ctrlKey: c, metaKey: m, key } = e;
	const host = getHost(me);
	if (a || c || m || key === "Tab" || key === "Shift" || !host) return; // Do not hijack
	if (e.target !== host) setFocus(host);
	if (host !== me) {
		const key = new KeyboardEvent("keydown", e); // So the key is handled from the trigger, as <u-listbox> handles keys on it
		if (!host.dispatchEvent(key)) e.preventDefault();
	} else if (onKey(me, e, host)) e.preventDefault(); // Prevent scrolling, submitting or navigating
};

// Returns true when the key is handled
const onKey = (
	me: UHTMLListboxContentElement,
	e: KeyboardEvent,
	host: HTMLElement,
) => {
	const { key } = e;
	const items = getItems(me);
	const active = getActive(me, host);
	const input = host.nodeName === "INPUT" ? (host as HTMLInputElement) : null;
	const self = host === me;
	const rtl = getComputedStyle(me).direction === "rtl"; // The arrows follow the direction the items are laid out in
	const prev = rtl ? "ArrowRight" : "ArrowLeft";
	const next = rtl ? "ArrowLeft" : "ArrowRight";

	if (!active) {
		if (self || (key !== prev && key !== "Backspace")) return false;
		if (input && (input.selectionEnd ?? input.value.length) !== 0) return false; // Not at the start of the input. Without a caret to read, i.e. type="email", only when empty
		return setActive(me, host, items[items.length - 1]);
	}

	const index = items.indexOf(active);
	const remove = key === "Backspace" || key === "Delete" || key === "Enter";
	if (remove || (key === " " && !input)) {
		if (!e.repeat && !attr(me, "aria-readonly")) active.click(); // The click removes it, so the option or the consumer decides
		return true;
	}
	if (key === prev) return setActive(me, host, items[index - 1] || active);
	if (key === next && (items[index + 1] || self))
		return setActive(me, host, items[index + 1] || active);
	if (key === "Home") return setActive(me, host, items[0]);
	if (key === "End") return setActive(me, host, items[items.length - 1]);
	if (self) return false; // Leave all other keys on its own host
	setActive(me, host, null); // Release the trigger, and leave the key to <u-listbox>
	return key === next;
};

// The trigger the element is directly before, otherwise the element itself, and nothing inside a button
const getHost = (me: UHTMLListboxContentElement): HTMLElement | null => {
	if (me._button) return null;
	return getListbox(me) ? (me.nextElementSibling as HTMLElement) : me; // Only connected by the trigger directly after it
};

// The item the host points to
const getActive = (me: UHTMLListboxContentElement, host: Element) => {
	const el = getActiveDescendant(host);
	return el && getItems(me).includes(el as HTMLElement) ? el : null;
};

const setActive = (
	me: UHTMLListboxContentElement,
	host: Element,
	item?: Element | null,
) => {
	for (const el of me.children) if (el !== item) attr(el, ACTIVE, null); // Also a mark left behind, i.e. on an item moved by a framework
	if (item || getActive(me, host)) setActiveDescendant(host, item); // Also removes the mark from the active option of <u-listbox>. Released only when pointing to an item, so the active option is otherwise left alone
	item?.scrollIntoView?.({ block: "nearest", inline: "nearest" }); // Using ?. as JSDOM does not support scrollIntoView
	return !!item;
};

// Every item has tabindex -1, as the host has focus. Written on rendered items too, so a copy equals its item
const setItem = (el: Element) => {
	attr(el, "tabindex", "-1");
	prop(el, "role", "option");
};

const getItems = (me: UHTMLListboxContentElement) => {
	const slot = me._selected.hidden ? me._consumer : me._selected;
	return slot.assignedElements() as HTMLElement[];
};

const findId = (nodes: NodeList, id: string | null): Node | undefined =>
	ARR.find.call(nodes, (n: Element) => n.id === id);

// On both slots, as an item inherits from the slot it is in
const announce = (me: UHTMLListboxContentElement, css?: string) => {
	for (const { style } of [me._selected, me._consumer])
		css
			? style.setProperty(SR_ANNOUNCE, css)
			: style.removeProperty(SR_ANNOUNCE);
};

// The <u-listbox> of its trigger: the <button popovertarget> it is inside, or the <button popovertarget>, the <input list>,
// or the <input> inside the <u-listbox>, it is directly before. Found by id, otherwise around the trigger, and only when the <u-listbox> counts the trigger as its own
// NOTE: Found by the elements themselves, without anything set up by <u-listbox>, as <u-listboxcontent> is connected first when it is before its <u-listbox>,
// i.e. when a framework inserts both at once
const getListbox = (me: UHTMLListboxContentElement) => {
	const trigger = me._button || me.nextElementSibling;
	const id =
		trigger && (attr(trigger, "list") || attr(trigger, "popovertarget"));
	let el: Element | null | undefined = id ? me._root?.getElementById(id) : null;
	if (!(el instanceof UHTMLListboxElement)) el = trigger;
	while (el && !(el instanceof UHTMLListboxElement)) el = el.parentElement;
	if (el && isLinked(el, me)) return el;
};

const getNear = (to = 1, at?: Node | MutationRecord | null): Element | null => {
	const el = at?.[to === 1 ? "nextSibling" : "previousSibling"];
	return el?.nodeType === 1 ? (el as Element) : el ? getNear(to, el) : null;
};

const getValue = (el: Element) =>
	attr(el, "value") || // Not input.value, as it is "on" without the attribute
	getText(el.nodeName === "INPUT" ? el.closest("label") : el);

// item is false inside a button, where the copy is not an item
const getData = (input: HTMLInputElement, item: boolean) => {
	const label = input.closest("label") as HTMLLabelElement;
	const data = tag("data", { value: getValue(input), slot: SLOT });

	if (item) setItem(data);
	data.append(...label.cloneNode(true).childNodes);
	for (const el of data.querySelectorAll("input,[id]"))
		el.nodeName === "INPUT" ? el.remove() : attr(el, "id", null);

	const { firstChild: first, lastChild: last } = data;
	if (first instanceof Text) first.data = first.data.trimStart();
	if (last instanceof Text) last.data = last.data.trimEnd();
	return data;
};

/**
 * SPECIFICATION
 *
 * <u-listboxcontent> shows what is selected in the <u-listbox> its trigger points to: the <button popovertarget> it is inside,
 * or the <button popovertarget>, the <input list>, or the <input> inside the <u-listbox>, it is directly before.
 * Anywhere else it is not connected to a <u-listbox>, also inside one, or by a button inside one, i.e. a button closing the popover
 * The vocabulary, and everything the listbox itself does, is specified in u-listbox.ts
 *
 * Rendering
 * - With a <u-listbox>: it renders a <data slot="selected"> for each selected option as its own children, so the consumer can style them.
 *   The <data> has the value of the option, and a copy of what is in its <label>, except the checkbox or radio, and without ids, as only the option is found by its id
 * - Only children with slot="selected" are its own. All other children belong to the consumer, and are never removed, and their content is never changed.
 *   Only role, tabindex, id and data-activedescendant are written on them, as on every child, as the element owns them
 *   They are shown while nothing is selected, i.e. as a placeholder, and are hidden while something is, through the slot without name
 * - What it renders is rendered again when the children change, as a framework writing its own text can replace every child,
 *   and once more after frameworks have rendered, as its trigger can be connected after it, while its <u-listbox> is already rendered
 * - Content inside a button: the <data> when one option is selected, and the number of selected options when more are.
 *   The number is rendered by CSS, in ::before of the element itself, to be translatable
 * - Content inside a button, with another <u-listboxcontent> directly before the button: it has data-bridge, and only shows the number,
 *   also when one option is selected, as the items are already shown before the button. Screen readers are then also told to navigate left to find them
 * - Content elsewhere: a <data role="option"> for each selected option, shown as an item, and the element itself is then the role="listbox".
 *   With a selected radio, the element has aria-readonly="true", and its item has no remove symbol and is never removed by a click or a key:
 *   a radio can not be unchecked by a click, and no event tells a framework that it was unchecked, so its state would not follow.
 *   On the element, as aria-readonly is not allowed on an option
 * - Content elsewhere is hidden while it has no child elements, so a listbox without items is never exposed. Content inside a button is never hidden
 * - A checked option that is disabled is not selected
 * - Without a <u-listbox>: nothing is rendered, and the children of the consumer are always shown.
 *   Elsewhere than in a button, each child element is then an item, also i.e. an <a> or a <button>, and the consumer removes it on click
 *
 * Host
 * - Items never get focus. The host has focus, and points to the active item by aria-activedescendant, like the owner of <u-listbox> points to its active option
 * - The host is the trigger the element is directly before: a <button popovertarget> or an <input list> outside the <u-listbox>, or the <input> inside it
 * - Without a <u-listbox>, the element is its own host, with tabindex="0"
 * - Content inside a button has no items, and no host
 * - The active item has data-activedescendant, for styling, and an id, so the host can point to it. Every item has tabindex="-1", so it is no tab stop
 * - Which item is active is only read from the host, and nothing is kept on the element
 *
 * Items
 * - Keys on a trigger are given to the element by <u-listbox>, before it handles them itself.
 *   A handled key is prevented, and <u-listbox> then leaves it alone. Keys on its own host are handled directly
 * - ArrowLeft or Backspace on a trigger with no active item: the last item becomes active, when the caret is at the start of the input, or always on a button
 * - ArrowLeft / ArrowRight on an active item: previous / next item, staying on the first. ArrowRight on the last item releases the trigger, which then has
 *   no active item, and <u-listbox> starts over with its own options. On its own host, the last item stays active
 * - Home / End on an active item: first / last item
 * - Backspace, Delete or Enter on an active item: remove the item, by a click on the item. Space too, except in an <input>, where it is text.
 *   The item of a checkbox clicks the checkbox of its option, so the option decides. The item of the consumer is only clicked,
 *   and what the click does by default is left alone, so an <a> is followed, and a <button> submits.
 *   The option of an item is the first selected option with the same value. Held down, it is only removed once
 * - Any other key on an active item of a trigger, i.e. ArrowUp, ArrowDown, a character or Escape: release the trigger, and leave the key to <u-listbox>,
 *   so it opens, moves into the options, or the character lands in the input or starts typeahead. On its own host, other keys are left alone
 * - With direction: rtl on the element, ArrowLeft and ArrowRight are swapped, as the items are then laid out from the right, with the trigger to the left of them
 * - Focus on its own host: the first item becomes active, unless one already is
 * - An item can get focus anyway, i.e. from a screen reader, and is then active. A key then moves focus back to the host, and is handled from there
 * - When focus leaves the host and the items, no item is active. <u-listbox> clears its trigger, and the element clears itself
 * - A press on the element: focus stays on, or moves to, the host, and the item pressed becomes active. Not by touch, where focus is left where it is
 * - Click anywhere on an item, also by assistive technology: remove the item, as by a key
 * - Content inside a <label>, elsewhere than in a button: every click in it is prevented, so a click on an item does not also activate the control of the <label>
 * - An item is kept while an option with its value is selected, also when the option is replaced by a new element, and its content follows the content of the option.
 *   An item of the consumer that is replaced by a new element with the same value, otherwise the same text, stays active
 * - When the active item is removed, the previous item becomes active, else the next item. "Removed" followed by the text of the item is announced through
 *   the item becoming active, as the screen reader announcing the new active item would cut off aria-live.
 *   Set on the slots in the shadow root, which the items inherit from, so the light DOM never gets a style attribute.
 *   With no item left, nothing is active, and it is announced through the live region. Its own host is then shown until focus leaves it, so focus is not lost to <body>
 *   Nothing else is announced: not what is selected, and not what is removed while no item is active
 */

// NOTE: ARC complains about aria-description because its rules engine validates against the ARIA 1.2 and not ARIA 1.3
// NOTE: aria-activedescendant on a combobox pointing to an item outside its popup goes beyond the ARIA specification, which only allows the popup it controls.
// Screen readers do announce it, while only JAWS reads aria-controls
