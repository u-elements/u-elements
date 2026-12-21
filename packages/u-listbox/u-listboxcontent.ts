// biome-ignore format: next-line
import { afterRender, attachStyle, attr, declarativeShadowRoot, getFocused, getRoot, getText, on, onMutation, prop, srText, tag, UHTMLElement } from "../utils";
// biome-ignore format: next-line
import { EVENT_KEY, EVENT_SYNC, getControl, isActive, isInput, isKeyIgnore, isSource, isTouch, syncActive } from "./utils";

declare global {
	interface HTMLElementTagNameMap {
		"u-listboxcontent": UHTMLListboxContentElement;
	}
}

const CHECKED = "li > label input:checked:not([disabled])" as "input"; // A disabled option is not selected, as it is not submitted with the form either. By attribute, as a disabled <fieldset> around does not count
const SLOT = "dynamic";
const X = 'var(--x, "\\00D7")';

export const UHTMLListboxContentStyle = `
:host(:not([hidden])) { display: inline-flex; flex-wrap: wrap; gap: .5ch }
:host([data-count])::before { content: var(--_count); --_count: attr(data-count) ' ' var(--sr-selected, "selected") }
:host([data-count][data-bridge])::before { content: var(--_count); content: var(--_count) / var(--sr-found, "Navigate left to find") ' ' attr(data-count) ' ' var(--sr-selected, "selected") }
::slotted([role="option"]) { cursor: pointer; display: inline-block }
::slotted([role="option"])::after { margin-inline: .5ch; content: ${X}; content: ${X} / ', ' var(--sr-remove, 'Press to remove') }
:host([aria-readonly="true"]) ::slotted([role="option"]) { cursor: auto }
:host([aria-readonly="true"]) ::slotted([role="option"])::after { content: none }`; // The text after "/" is the alternative text, read by screen readers instead of what is shown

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
	_announce?: () => void; // Restores the aria-label of the item announcing a removal
	_button?: HTMLButtonElement | null;
	_dynamic: HTMLSlotElement;
	_manual: HTMLSlotElement;
	_unbind?: [ReturnType<typeof onMutation>, ...(() => void)[]]; // Using underscore instead of private fields for backwards compatibility

	constructor() {
		super();
		const shadow = attachStyle(this, UHTMLListboxContentStyle);
		this._manual = shadow.querySelector("slot") as HTMLSlotElement;
		this._dynamic = shadow.appendChild(tag("slot", { name: SLOT }));
	}
	connectedCallback() {
		const btn = this.closest("button");
		this._button = btn;
		this._unbind = [
			onMutation(this, render, { childList: true }),
			on(getRoot(this), `${EVENT_KEY} ${EVENT_SYNC}`, this, true),
			on(this, btn ? "" : "click focus blur keydown mousedown", this, true),
		];
		if (!(attr(this, "aria-label") || attr(this, "aria-labelledby"))?.trim())
			prop(this, "ariaLabel", btn ? null : srText(this, "label", "selected"));
		prop(this, "ariaOrientation", btn ? null : "horizontal");
		prop(this, "role", btn ? null : "listbox");
		afterRender(() => render(this)); // Once more, as its trigger can be connected after it, while its <u-listbox> is already rendered and syncs no more
	}
	disconnectedCallback() {
		this._announce?.();
		this._unbind?.map((off) => off());
		this._unbind = this._button = this._announce = undefined;
	}
	handleEvent(e: Event) {
		if (e.defaultPrevented) return;
		if (e.type === "blur") onBlur(this);
		if (e.type === "click") onClick(this, e as MouseEvent);
		if (e.type === "focus") onFocus(this, e);
		if (e.type === "mousedown") onMouseDown(this, e as MouseEvent);
		if (e.type === EVENT_SYNC && getListbox(this) === e.target) render(this);
		if (e.type === EVENT_KEY || e.type === "keydown")
			onKeyDown(this, e as KeyboardEvent);
	}
}

const render = (me: UHTMLListboxContentElement, r?: MutationRecord[]) => {
	if (!me.isConnected) return; // Not connected
	const btn = me._button;
	const listbox = getListbox(me);
	const checked = listbox?.querySelectorAll(CHECKED) || [];
	const dynamic = checked.length;
	const isBridge =
		btn?.previousElementSibling instanceof UHTMLListboxContentElement;
	const isCount = btn && dynamic > (isBridge ? 0 : 1);

	// Sync listbox
	if (listbox) {
		const prev = me._dynamic.assignedElements() as HTMLDataElement[];
		for (const input of isCount ? [] : checked) {
			const a = getData(input);
			const b = prev.find((el) => el.value === a.value);
			if (!b) me.append(a);
			else if (prev.splice(prev.indexOf(b), 1) && b.innerHTML !== a.innerHTML) {
				b.textContent = "";
				b.append(...a.childNodes); // Follow the content of the option
			}
		}
		for (const el of prev) el.remove(); // Remove unchecked
		r = me._unbind?.[0]?.takeRecords(); // Update records
	}

	// Sync state
	const readOnly = !btn && checked[0]?.type === "radio";
	attr(me, "aria-readonly", readOnly ? "true" : null);
	attr(me, "data-bridge", isBridge ? "" : null);
	attr(me, "data-count", isCount ? `${dynamic}` : null);
	attr(me, "tabindex", btn || listbox ? null : "0");
	prop(me, "hidden", !(btn || me.contains(getFocused(me)) || me.children[0]));
	prop(me._dynamic, "hidden", !dynamic);
	prop(me._manual, "hidden", !!dynamic);
	for (const child of me.children) {
		prop(child, "ariaSelected", btn ? null : "true");
		prop(child, "role", btn ? null : "option");
		attr(child, "tabindex", btn ? null : "-1");
	}

	if (btn) return; // No announce if in button
	const record = r?.find((r) => [...r.removedNodes].some(isActive));
	if (record) onRemoved(me, record);
};

const onRemoved = (me: UHTMLListboxContentElement, r: MutationRecord) => {
	me._announce?.(); // Restore if a previous change is pending
	if (attr(me, "aria-readonly") === "true") return; // No announce if readonly
	const host = getListbox(me) || me;
	const removed = Array.prototype.find.call(r.removedNodes, isActive);
	const move = [...me.children].find((v) => attr(v, "value") === removed.value);
	if (move) return syncActive(host, move); // Item might be just moved

	const nextItem = getNear(-1, r) || getNear(1, r);
	const nextFocus = nextItem || getTrigger(me);
	const nextLabel = attr(nextFocus, "aria-label");
	const tempLabel = `${srText(me, "removed", "Removed")} ${getText(removed)}, ${nextLabel || getText(nextFocus)}${nextItem ? `, ${srText(me, "remove", "Press to remove")}` : ""}`;
	const timer = setTimeout(() => me._announce?.(), 300);

	me._announce = () => {
		clearTimeout(timer);
		attr(nextFocus, "aria-label", nextLabel);
		me._announce = undefined;
	};
	attr(nextFocus, "aria-label", tempLabel);
	return syncActive(host, nextItem);
};

const onBlur = (me: UHTMLListboxContentElement) => {
	prop(me, "hidden", !me.childElementCount);
	syncActive(getListbox(me) || me);
};

const onFocus = (me: UHTMLListboxContentElement, e: Event) => {
	const item = me === e.target ? me.children[0] : (e.target as Element);
	syncActive(getListbox(me) || me, item);
};

// Focus stays on the host, and the item pressed becomes active
const onMouseDown = (me: UHTMLListboxContentElement, e: MouseEvent) => {
	e.preventDefault(); // Focus never moves to the item
	const host = getListbox(me) || me;
	const item = (e.target as Element)?.closest?.('[role="option"]');
	if (!isTouch() && !isSource(host, getFocused(me))) getTrigger(me).focus();
	if (item) syncActive(host, item);
};

const onClick = (me: UHTMLListboxContentElement, e: MouseEvent) => {
	if (me.closest("label")) e.preventDefault(); // Prevent clicks if inside <label>
	if (attr(me, "aria-readonly") === "true") return;

	const el = e.target as Node;
	const item = me._dynamic.assignedElements().find((item) => item.contains(el));
	for (const el of (item && getListbox(me)?.querySelectorAll(CHECKED)) || [])
		if (getValue(el) === item?.getAttribute("value")) return el.click();
};

// Keys given by <u-listbox> from its trigger, or on its own host, or on an item that got focus anyway, i.e. from a screen reader
const onKeyDown = (me: UHTMLListboxContentElement, e: KeyboardEvent) => {
	if (me.hidden || me._button || isKeyIgnore(e)) return;
	const listbox = getListbox(me);
	if (e.type === EVENT_KEY && e.target !== listbox) return; // Key from another <u-listbox>

	const arrows = ["ArrowLeft", "ArrowRight"];
	const rtl =
		arrows.includes(e.key) && window.getComputedStyle(me).direction === "rtl"; // Only read on the arrows it swaps, as the computed style can force a style recalculation
	const [prev, next] = rtl ? arrows.reverse() : arrows; // Arrows follow the direction the items are laid out in, from the dir attribute or CSS
	const slot = me._dynamic.hidden ? me._manual : me._dynamic;
	const items = slot.assignedElements() as HTMLElement[];
	const idx = items.findIndex(isActive);
	const end = items.length - 1;
	const moves: Record<string, number> = {
		[prev]: idx < 0 ? end : Math.max(0, idx - 1), // From the trigger to the last item, otherwise staying on the first
		...(listbox && items[idx] ? { Escape: -1 } : null), // TODO CHECK WITH KRISTOFFER
		...(listbox && idx < 0
			? null
			: { [next]: idx < end ? idx + 1 : listbox ? -1 : end }), // From the last item back to the trigger, while its own host stays on the last. Not from the trigger, where the caret moves
	};

	if (e.type === "keydown" && e.target !== me) {
		getTrigger(me).focus(); // An item had focus, i.e. from a screen reader, so focus moves back to the host
		syncActive(listbox || me, items[idx]); // Still active, as focus on the host starts over
	}

	const isRemove = items[idx] && /^(Enter|Delete|Backspace|\s)$/.test(e.key);
	if (isRemove || e.key in moves) e.preventDefault(); // Also makes <u-listbox> leave the key alone
	if (isRemove) return e.repeat || items[idx].click(); // Once per press
	if (e.key in moves) syncActive(listbox || me, items[moves[e.key]]);
};

const getValue = (input: HTMLInputElement) =>
	attr(input, "value") || getText(input.labels?.[0]);

const getTrigger = (me: UHTMLListboxContentElement) =>
	((getListbox(me) && me.nextElementSibling) as HTMLElement) || me; // What has focus while an item is active

const getListbox = (me: UHTMLListboxContentElement) => {
	const el = getControl(me._button || me.nextElementSibling); // Not by role="combobox", as <u-listbox> only sets up a late trigger when it renders or gets focus
	return el && attr(el, "role") === "listbox" ? el : null;
};

const getNear = (to = 1, at?: Node | MutationRecord | null): Element | null => {
	const el = at?.[to === 1 ? "nextSibling" : "previousSibling"];
	return el?.nodeType === 1 ? (el as Element) : el ? getNear(to, el) : null;
};

const getData = (input: HTMLInputElement) => {
	const data = tag("data", { value: getValue(input), slot: SLOT });

	data.append(...(input.labels?.[0]?.cloneNode(true).childNodes || []));
	for (const el of data.querySelectorAll("input,[id]"))
		isInput(el) ? el.remove() : attr(el, "id", null); // Sanitize inputs and ids

	const { firstChild: first, lastChild: last } = data; // Trim text
	if (first instanceof Text) first.data = first.data.trimStart();
	if (last instanceof Text) last.data = last.data.trimEnd();
	return data;
};

/**
 * SPECIFICATION
 *
 * <u-listboxcontent> shows what is selected in the <u-listbox> its trigger points to by aria-controls: the <button> of the <u-listbox> it is inside,
 * or the <button> or the filter <input> of the <u-listbox> it is directly before.
 * Anywhere else it is not connected to a <u-listbox>, also inside one, or by popovertarget alone
 * The vocabulary, and everything the listbox itself does, is specified in u-listbox.ts
 *
 * Rendering
 * - With a <u-listbox>: it renders a <data slot="dynamic"> for each selected option as its own children, so the consumer can style them.
 *   The <data> has the value of the option, and a copy of what is in its <label>, except the checkbox or radio, and without ids, as only the option is found by its id.
 *   Items are in the order of the options when first rendered, and an option selected later is added last
 * - Only children with slot="dynamic" are its own. All other children belong to the consumer, and are never removed, and their content is never changed.
 *   Only role, aria-selected, tabindex, id and data-activedescendant are written on them, and aria-label while a removal is announced, as on every child, as the element owns them
 *   They are shown while nothing is selected, i.e. as a placeholder, and are hidden while something is, through the slot without name
 * - What it renders is rendered again when the children change, as a framework writing its own text can replace every child,
 *   and once more after frameworks have rendered, as its trigger can be connected after it, while its <u-listbox> is already rendered
 * - Content inside a button: the <data> when one option is selected, and the number of selected options when more are.
 *   The number is rendered by CSS, in ::before of the element itself, to be translatable
 * - Content inside a button, with another <u-listboxcontent> directly before the button: it has data-bridge, and only shows the number,
 *   also when one option is selected, as the items are already shown before the button. Screen readers are then also told to navigate left to find them
 * - Content elsewhere: a <data role="option"> for each selected option, shown as an item, and the element itself is then the role="listbox",
 *   with aria-orientation="horizontal", and named by aria-label from --sr-label, defaulting to "selected". The name is written on connect, and left alone when the consumer has set a non-empty aria-label or aria-labelledby.
 *   NOTE: The name intentionally goes stale: once written, it does not follow --sr-label when it changes
 *   With a selected radio, the element has aria-readonly="true", and its item has no remove symbol and is never removed by a click or a key:
 *   a radio can not be unchecked by a click, and no event tells a framework that it was unchecked, so its state would not follow.
 *   On the element, as aria-readonly is not allowed on an option.
 *   Its item can still be active, so a screen reader can read it. The keys that remove are then prevented and do nothing,
 *   and when another radio is selected instead, nothing is announced and no item is active
 * - Content elsewhere is hidden while it has no child elements, so a listbox without items is never exposed. Content inside a button is never hidden
 * - A checked option that is disabled is not selected
 * - Without a <u-listbox>: nothing is rendered, and the children of the consumer are always shown.
 *   Elsewhere than in a button, each child element is then an item, also i.e. an <a> or a <button>, and the consumer removes it on click
 *
 * Host
 * - Items never get focus. The host has focus, and points to the active item by aria-activedescendant, like the owner of <u-listbox> points to its active option
 * - With a <u-listbox>, the <u-listbox> and every control of it point to the active item, like they point to its active option. The one with focus is the host,
 *   as a screen reader only reads aria-activedescendant there. So the items before the button are reached from the input inside the popover, and the items before the input inside are reached from the button.
 *   When focus has to move to a host, it moves to the trigger the element is directly before: its <button> or its <input>
 * - Without a <u-listbox>, the element is its own host, with tabindex="0"
 * - Content inside a button has no items, and no host, and neither role nor aria-orientation. It writes no aria-label, and removes none written before, unless the consumer has named it
 * - The active item has data-activedescendant, for styling, and an id, so the host can point to it. Every item has tabindex="-1", so it is no tab stop
 * - Which item is active is read from data-activedescendant on the items, and nothing is kept on the element
 *
 * Items
 * - Keys on a trigger are given to the element by <u-listbox>, before it handles them itself.
 *   A handled key is prevented, and <u-listbox> then leaves it alone. Keys on its own host are handled directly
 * - ArrowLeft on a trigger with no active item: the last item becomes active, when the caret is at the start of the input, or always on a button,
 *   also while an option is active. A closed popover is never opened by it, also when the items are before the input inside it
 * - ArrowLeft / ArrowRight on an active item: previous / next item, staying on the first. ArrowRight on the last item releases the trigger, which then has
 *   no active item, and no active option either, until the next key or change in <u-listbox>. On its own host, the last item stays active
 * - Backspace, Delete, Enter or Space on an active item: remove the item, by a click on the item. Space also in an <input>, where it is otherwise text.
 *   The item of a checkbox clicks the checkbox of its option, so the option decides. The item of the consumer is only clicked,
 *   and what the click does by default is left alone, so an <a> is followed, and a <button> submits.
 *   The option of an item is the first selected option with the same value. Held down, it is only removed once
 * - Escape on an active item of a trigger: only release the trigger. The key is prevented, so the popover stays open, and closes on the next press
 * - Any other key on an active item of a trigger, i.e. ArrowUp, ArrowDown or a character: release the trigger, and leave the key to <u-listbox>,
 *   so it opens, moves into the options, or the character lands in the input or starts typeahead. On its own host, other keys are left alone
 * - With direction: rtl on the element, ArrowLeft and ArrowRight are swapped, as the items are then laid out from the right, with the trigger to the left of them.
 *   Read from the computed style, so both the dir attribute and CSS count, and only on ArrowLeft and ArrowRight, as reading it can force a style recalculation
 * - Focus on its own host: the first item becomes active
 * - An item can get focus anyway, i.e. from a screen reader, and is then active. A key then moves focus back to the host, and is handled from there
 * - When focus leaves the host and the items, no item is active. <u-listbox> clears its trigger, and the element clears itself.
 *   Its own host also clears itself when the window loses focus, and starts over on the first item when focus is back
 * - A press on the element: focus stays on, or moves to, the host, and the item pressed becomes active. Not by touch, where focus is left where it is
 * - Click anywhere on an item, also by assistive technology: remove the item, as by a key
 * - Content inside a <label>, elsewhere than in a button: every click in it is prevented, so a click on an item does not also activate the control of the <label>
 * - An item is kept while an option with its value is selected, also when the option is replaced by a new element, and its content follows the content of the option.
 *   An item of the consumer that is replaced by a new element with the same value stays active. Without a value, the previous item becomes active, as when it is removed
 * - When the active item is removed, the previous item becomes active, else the next item. "Removed" followed by the text of the item is announced through
 *   the item becoming active, as the screen reader announcing the new active item would cut off aria-live.
 *   Written as aria-label on that item for 300 ms: the whole name, "Removed Poland, Sweden, Press to remove", as aria-label replaces the name,
 *   and not through ::before, as styles of the consumer can replace generated content. An aria-label of the consumer is restored after, also when another removal comes first
 *   With no item left, nothing is active, and it is written as aria-label on the trigger instead, otherwise on its own host, for the same 300 ms:
 *   "Removed Poland, " followed by its aria-label, otherwise its text. Not through the live region. Its own host is then shown until focus leaves it, so focus is not lost to <body>
 *   Nothing else is announced: not what is selected, not what is removed while no item is active, and nothing with a selected radio
 */

// NOTE: aria-activedescendant on a combobox pointing to an item outside its popup goes beyond the ARIA specification, which only allows the popup it controls.
// Screen readers do announce it, while only JAWS reads aria-controls
