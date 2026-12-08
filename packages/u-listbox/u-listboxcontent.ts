import {
	ariaNotify,
	attachStyle,
	attr,
	declarativeShadowRoot,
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
import { UHTMLListboxElement } from "./u-listbox";

/**
 * SPECIFICATION
 *
 * <u-listboxcontent> shows what is selected in the <u-listbox> its trigger points to: the <button popovertarget> it is inside,
 * or the <button popovertarget> or <input list> it is directly before. It can also be inside the <u-listbox>.
 * The vocabulary, and everything the listbox itself does, is specified in u-listbox.ts
 *
 * Rendering
 * - With a <u-listbox>: it renders a <data slot="selected"> for each selected option as its own children, so the consumer can style them.
 *   The <data> has the value of the option, and a copy of what is in its <label>, except the checkbox or radio, and without ids, as only the option is found by its id
 * - Only children with slot="selected" are its own. All other children belong to the consumer, and are never removed, and their content is never changed.
 *   Only role and tabindex are written on them, as on every child, as the element owns both
 *   They are shown while nothing is selected, i.e. as a placeholder, and are hidden while something is, through the slot without name
 * - What it renders is rendered again when the children change, as a framework writing its own text can replace every child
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
 * Items
 * - ArrowLeft / ArrowRight on an item: focus previous / next item. ArrowRight on the last item focuses what ArrowLeft leads to the items from:
 *   the trigger or the input the content is directly before
 * - Click on the remove symbol, a press by assistive technology, or Backspace or Delete on an item: remove the item, by a click on the item.
 *   The item of a checkbox clicks the checkbox of its option, so the option decides. The item of the consumer is only clicked,
 *   and what the click does by default is left alone, so an <a> is followed, and a <button> submits
 * - Enter or Space on the item of a checkbox: remove the item, like Backspace and Delete. On an item of the consumer, without a <u-listbox>, both keys are left to the consumer,
 *   so an <a> or a <button> is activated by the browser, and any other element does nothing
 *   The option of an item is the first selected option with the same value
 * - Click on the rest of an item: focus the item. Only its remove symbol has pointer events, so the item is found by where the click is.
 * - Content inside a <label>, elsewhere than in a button: every click in it is prevented, so a click on an item does not also activate the control of the <label>
 * - Home / End on an item: focus first / last item
 * - A character, ArrowUp or ArrowDown on an item: focus the trigger. A character is also passed on to the trigger as a keydown,
 *   so the <u-listbox> opens, and the character lands in its input or starts typeahead. All other keys are left alone, i.e. Escape and screen reader modifiers
 * - Every item is a tab stop, unless the element is directly before a trigger of its <u-listbox>: the <button popovertarget>, the <input>, or the list
 *   when there is no input. ArrowLeft on the trigger then leads to the items, and no item is a tab stop. Inside a <u-listbox>, elsewhere than before its input or list,
 *   every item is a tab stop, as nothing leads to them, and ArrowRight, ArrowUp, ArrowDown and characters are left alone
 * - An item is kept while it is an equal copy of a selected option, also when the option is replaced by a new element, and is otherwise replaced by a new element.
 *   Focus follows to an item with the same value, so it is kept when the content of the option changes, or when the consumer renders a new element for the same value
 * - When an item with focus is removed, focus moves to the previous item, else first item, else trigger, else the element itself.
 *   The element itself then has tabindex="0" and is shown until focus leaves it, as focus would otherwise be lost to <body>
 *   "Removed" followed by the text of the item is announced through the item getting focus, as the screen reader announcing the new focus would cut off aria-live.
 *   Set on the slots in the shadow root, which the items inherit from, so the light DOM never gets a style attribute.
 *   When the element itself gets focus, it is announced through the live region after focus, as a listbox is announced by its name and not its content.
 *   Nothing is announced when the trigger gets focus
 *   Nothing else is announced: not what is selected, and not what is removed while focus is elsewhere
 */

// NOTE: ARC complains about aria-description because its rules engine validates against the ARIA 1.2 and not ARIA 1.3

declare global {
	interface HTMLElementTagNameMap {
		"u-listboxcontent": UHTMLListboxContentElement;
	}
}

const CHECKED = "li > label input:checked:not([disabled])" as "input"; // A disabled option is not selected, as it is not submitted with the form either. By attribute, as a disabled <fieldset> around does not count
const EVENT_SYNC = "u-listboxcontent-sync"; // Internal events from <u-listbox>, intentionally undocumented
const EVENT_FOCUS = "u-listboxcontent-focus";
const EVENTS_SELF = "click focus blur keydown";
const EVENTS_ROOT = `${EVENT_SYNC} ${EVENT_FOCUS}`;
const FOCUS = { focusVisible: true };
const SLOT = "selected";
const SR_ANNOUNCE = "--sr-announce"; // Set on the slots for what gets focus to announce, as slotted items inherit from their slot, so style is never written in the light DOM
const SR_COUNT = `content: attr(data-count) ' ' var(--sr-selected, "selected")`; // Fallbacks instead of declarations on :host, so translations can be set once on :root
const X = 'var(--x, "\\00D7")';

export const UHTMLListboxContentStyle = `
:host(:not([hidden])) { display: inline-flex; flex-wrap: wrap; gap: .5ch }
::slotted([role="option"])::before { content: '' / var(${SR_ANNOUNCE}) }
:host([data-count])::before { ${SR_COUNT} }
:host([data-count][data-bridge])::before { ${SR_COUNT} / var(--sr-found, "Navigate left to find") ' ' attr(data-count) ' ' var(--sr-selected, "selected") }
::slotted([role="option"]) { cursor: pointer; pointer-events: none; display: inline-block }
::slotted([role="option"])::after { padding-inline: .5ch; pointer-events: auto; content: ${X}; content: ${X} / ', ' var(--sr-remove, 'Press to remove') }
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
	_focus?: Node | null;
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
		this._unmutate = onMutation(this, onMutations, { childList: true }); // Renders now, before observing, and when the consumer or a framework changes the children
		on(this._root, EVENTS_ROOT, this, true);
		on(this, EVENTS_SELF, this, true);
	}
	disconnectedCallback() {
		if (this._root) off(this._root, EVENTS_ROOT, this, true);
		off(this, EVENTS_SELF, this, true);
		clearTimeout(this._announce);
		this._unmutate?.();
		// biome-ignore format: next line
		this._unmutate = this._announce = this._root = this._focus = this._button = undefined;
	}
	handleEvent(e: Event) {
		if (e.defaultPrevented) return;
		if (e.type === "blur") setTimeout(onBlur, 0, this, e.target);
		if (e.type === "click") onClick(this, e as MouseEvent);
		if (e.type === "focus") onFocus(this, e);
		if (e.type === "keydown") onKeyDown(this, e as KeyboardEvent);
		if (e.type === EVENT_SYNC) onSync(this, e);
		if (e.type === EVENT_FOCUS) onLead(this, e);
	}
}

// ArrowLeft or Backspace at the start of a trigger leads to the last item
const onLead = (me: UHTMLListboxContentElement, e: Event) => {
	if (me._button || e.target !== getList(me) || !getOwner(me)) return; // Only content directly before a trigger of the <u-listbox> sending the event
	const slot = me._selected.hidden ? me._consumer : me._selected;
	const item = slot.assignedElements().pop();
	if (item instanceof HTMLElement) item.focus(FOCUS);
};

const onSync = (me: UHTMLListboxContentElement, e?: Event) => {
	const list = getList(me);
	if (e && e.target !== list) return;

	const button = me._button;
	const bridge = getNear(-1, button) instanceof UHTMLListboxContentElement;
	const checked = list?.querySelectorAll(CHECKED) || [];
	const count = checked.length;
	const render = !button || (!bridge && count === 1);
	const read = !button && Array.prototype.some.call(checked, isRadio);
	const owner = !button && getOwner(me);

	attr(me, "aria-readonly", read ? "true" : null); // On the listbox, as an option can not be read only. A radio can not be unchecked by a click
	attr(me, "data-bridge", bridge ? "" : null);
	attr(me, "data-count", !render && count ? `${count}` : null);
	prop(me._selected, "hidden", !count);
	prop(me._consumer, "hidden", !!count);

	const prev = me._selected.assignedElements();
	const next = render ? Array.from(checked, (el) => getData(el, owner)) : [];
	const items = next.map((data) => {
		const at = prev.findIndex((el) => el.isEqualNode(data));
		return at === -1 ? data : prev.splice(at, 1)[0]; // Keep an equal copy, so it keeps its focus
	});
	let after: Element | null = null;

	for (const el of prev) el.remove(); // No longer a copy of a selected option
	for (const el of items.reverse()) {
		if (el.parentNode !== me || el.nextElementSibling !== after)
			me.insertBefore(el, after); // Only when new or out of order, as moving an element takes its focus
		after = el;
	}
};

const onMutations = (me: UHTMLListboxContentElement, r?: MutationRecord[]) => {
	onSync(me); // First, so what follows sees what is rendered. Also when the children change, as a framework can replace every child when it writes its own text, i.e. React and Vue with a single text child. Changes nothing when nothing is missing
	const button = me._button;
	const label = !button && (attr(me, "aria-label") || srText(me, "selected"));
	const owner = !button && getOwner(me);
	const self = !button && me._focus === me; // Has focus itself, after its last item was removed with nothing else to move to

	attr(me, "tabindex", self ? "0" : null); // Only while it has focus itself. Not -1, as a shadow host with a negative tabindex takes its children out of the tab order
	prop(me, "ariaLabel", label || null);
	prop(me, "ariaOrientation", button ? null : "horizontal");
	prop(me, "hidden", !(button || self || me.childElementCount)); // Shown while it has focus, so focus is not lost
	prop(me, "role", button ? null : "listbox");

	if (button) return;
	for (const child of me.children) setItem(child, owner);

	if (!me._focus) return; // Did not have focus
	const arr = Array.prototype;
	const value = attr(me._focus as Element, "value");
	const move = arr.find.call(me.children, (el) =>
		value === null ? el.isEqualNode(me._focus) : attr(el, "value") === value,
	); // By value, so focus follows when the content of an item changes
	const prev = r?.find((r) => arr.includes.call(r.removedNodes, me._focus));
	if (move || !prev) return move?.focus?.(FOCUS); // Element moved or added

	const item = getNear(-1, prev) || getNear(1, prev);
	const next = item || getOwner(me) || me; // Itself when there is nothing else, so focus is not lost to <body>
	const text = `${srText(me, "removed", "Removed")} ${getText(me._focus).replace(/\s+/g, " ")}`;

	if (item) {
		clearTimeout(me._announce);
		me._announce = setTimeout(announce, 300, me, null);
		announce(me, `'${text.replace(/[\\']/g, "\\$&")}, '`); // Before focus, so the item announces it through its ::before. Backslash and quote escaped, as either would end the CSS string
	}
	if (next === me) attr(me, "tabindex", "0"); // Focusable. Not -1, as Tab from a focused shadow host with -1 inside another shadow root goes back to the start of that root in Chromium and WebKit
	if (next === me) prop(me, "hidden", false);
	(next as HTMLElement)?.focus?.(FOCUS);
	if (!me.contains(next)) me._focus = null; // Focus has left, and Firefox and WebKit do not blur an element that is removed. Otherwise focus would follow when its option is picked again
	if (next === me) ariaNotify(text); // After focus, as a listbox is announced by its name and not its content. Assertive, so the focus does not cut it off
};

// Keep track of focused element, and prepare the live region, as a screen reader can miss text written to a live region it has not seen yet
const onFocus = (me: UHTMLListboxContentElement, e: Event) => {
	me._focus = e.target as Node | null;
	ariaNotify();
};

const onBlur = (me: UHTMLListboxContentElement, el: unknown) => {
	if (me._focus !== el || getFocused(me) === el) return;
	me._focus = null;
	if (el === me) onMutations(me); // Not focusable, and hidden without items, once focus leaves
};

const onClick = (me: UHTMLListboxContentElement, e: MouseEvent) => {
	if (me._button) return; // Never prevent inside button
	const { clientX: x, clientY: y, target: el } = e;

	if (me.closest("label")) e.preventDefault(); // Prevent clicks if inside <label>
	for (const item of me.children as HTMLCollectionOf<HTMLElement>) {
		if (item.slot === SLOT && item.contains(el as Node)) {
			if (attr(me, "aria-readonly")) return item.focus?.(FOCUS); // A press by assistive technology on the copy of a radio
			const checked = getList(me)?.querySelectorAll(CHECKED) || [];
			const value = attr(item, "value");
			const input = Array.prototype.find.call(
				checked,
				(input) => getValue(input) === value, // Not a selector, as the value is the text of an option without a value attribute
			);
			return input?.click(); // The option decides. The item of the consumer is removed by the consumer
		}
		const { x: l, y: t, bottom: b, right: r } = item.getBoundingClientRect(); // Use coordinates since pointer-events: none will prevent correct event.target
		if (x >= l && x <= r && y >= t && y <= b) return item.focus?.(FOCUS);
	}
};

const onKeyDown = (me: UHTMLListboxContentElement, e: KeyboardEvent) => {
	const { altKey: a, ctrlKey: c, metaKey: m, key, target: el } = e;
	if (a || c || m || key === "Tab" || key === "Shift" || me._button) return; // Do not hijack

	const slot = me._selected.hidden ? me._consumer : me._selected;
	const items = slot.assignedElements() as HTMLElement[];
	const index = items.findIndex((item) => item.contains(el as Node));
	const click = items[index]?.slot === SLOT && (key === " " || key === "Enter");
	const read = !!attr(me, "aria-readonly");
	let next: Element | null | undefined;

	if (click || key === "Backspace" || key === "Delete") {
		e.preventDefault(); // Prevent scroll on Space, and going back in history on Backspace
		return e.repeat || read || items[index]?.click?.();
	}
	if (key === "End") next = items[items.length - 1];
	if (key === "Home") next = items[0];
	if (key === "ArrowLeft") next = items[index - 1];
	if (key === "ArrowRight") next = items[index + 1] || getOwner(me);
	if (key === "ArrowDown" || key === "ArrowUp") next = getOwner(me); // Only focus, as the trigger has its own keys from there
	if (next instanceof HTMLElement) {
		e.preventDefault(); // Prevent scrolling, submitting or navigating
		next.focus(FOCUS);
	}
	if (key.length === 1) {
		const owner = getOwner(me) as HTMLElement | null;
		owner?.focus?.(FOCUS);
		owner?.dispatchEvent(new KeyboardEvent("keydown", e)); // So the character is not lost
	}
};

// The trigger ArrowLeft leads to the items from, as <u-listbox> moves from its controls to the element directly before them:
// the button it is inside, or the button, input or list of its <u-listbox> it is directly before
const getOwner = (me: UHTMLListboxContentElement) => {
	const list = getList(me);
	const next = me._button || me.nextElementSibling;
	if (!list || !next || me._button) return list && me._button;
	const inside = list.contains(next);
	const id = list.id;
	const control =
		!!id && (attr(next, "list") || attr(next, "popovertarget")) === id;
	const own =
		next === list.querySelector("input:not(:scope li input)") ||
		next === list.getElementsByTagName("li")[0]?.parentElement; // Found as <u-listbox> finds its input and list, so any list element works
	return (control && !inside) || own ? next : null;
};

// Every item is a tab stop, unless a trigger leads to the items by ArrowLeft. Written on rendered items too, so a copy equals its item
const setItem = (el: Element, owner: unknown) => {
	attr(el, "tabindex", owner ? "-1" : "0");
	prop(el, "role", "option");
};

const isRadio = (input: HTMLInputElement) => input.type === "radio";

// On both slots, as an item inherits from the slot it is in
const announce = (me: UHTMLListboxContentElement, css: string | null) => {
	for (const { style } of [me._selected, me._consumer])
		css === null
			? style.removeProperty(SR_ANNOUNCE)
			: style.setProperty(SR_ANNOUNCE, css);
};

const getList = (me: UHTMLListboxContentElement) => {
	const owner = me._button || me.nextElementSibling;
	const id = owner && (attr(owner, "list") || attr(owner, "popovertarget"));
	const el = id && me._root?.getElementById(id);
	if (el instanceof UHTMLListboxElement) return el;
	for (let el: Element | null = me; el; el = el.parentElement)
		if (el instanceof UHTMLListboxElement) return el;
};

const getNear = (to = 1, at?: Node | MutationRecord | null): Element | null => {
	const el = at?.[to === 1 ? "nextSibling" : "previousSibling"];
	return el?.nodeType === 1 ? (el as Element) : el ? getNear(to, el) : null;
};

const getValue = (input: HTMLInputElement) =>
	attr(input, "value") || getText(input.closest("label")); // Not input.value, as it is "on" without the attribute

// owner is false inside a button, where the copy is not an item
const getData = (input: HTMLInputElement, owner: unknown) => {
	const label = input.closest("label") as HTMLLabelElement;
	const data = tag("data", { value: getValue(input), slot: SLOT });

	if (owner !== false) setItem(data, owner);
	data.append(...label.cloneNode(true).childNodes);
	for (const el of data.querySelectorAll("input,[id]"))
		el.nodeName === "INPUT" ? el.remove() : attr(el, "id", null);

	const { firstChild: first, lastChild: last } = data;
	if (first instanceof Text) first.data = first.data.trimStart();
	if (last instanceof Text) last.data = last.data.trimEnd();
	return data;
};
