// biome-ignore format: next-line
import { afterRender, attachStyle, attr, declarativeShadowRoot, getFocused, getInputLabel, getRoot, getText, on, onMutation, prop, srText, tag, UHTMLElement } from "../utils";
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
	const nextLabel = attr(nextFocus, "aria-label"); // Restored after, as it belongs to the consumer
	const tempLabel = `${srText(me, "removed", "Removed")} ${getText(removed)}, ${getInputLabel(nextFocus) || getText(nextFocus)}${nextItem ? `, ${srText(me, "remove", "Press to remove")}` : ""}`;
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
	if (first instanceof Text) first.data = first.data.replace(/^\s+/, "");
	if (last instanceof Text) last.data = last.data.replace(/\s+$/, "");
	return data;
};

/**
 * SPECIFICATION
 * The tests are the specification of behavior: the content group of u-listbox.suite.ts, and "u-listboxcontent" in u-listbox.spec.ts.
 * What follows is what the tests do not say. The vocabulary of <u-listbox> is in u-listbox.ts
 *
 * Vocabulary
 * - Its <u-listbox> is the one its trigger points to by aria-controls: the <button> it is inside, or the <button> or filter <input> it is directly before.
 *   Anywhere else, also inside a <u-listbox> or by popovertarget alone, it has none, and its own children are the items, with itself as host and tab stop
 * - Inside a button it shows a copy of the one selected option, or the number of selected options, and has no items, no host and no role.
 *   Elsewhere it is a horizontal listbox, with a removable item for each selected option
 * - The host is the element with focus while an item is active: the trigger, or itself without a <u-listbox>
 *
 * Why
 * - It renders a <data slot="dynamic"> for each selected option as its own light DOM children, so the consumer can style them.
 *   Only children with slot="dynamic" are its own. Every other child belongs to the consumer, is never removed, and its content is never changed:
 *   it is shown while nothing is selected, i.e. as a placeholder, and hidden by the slot without name while something is
 * - Items are in the order of the options when first rendered, and an option selected later is added last, so items do not jump while picking
 * - The copy has no ids, as only the option is found by its id. An item is matched to its option by value, so it is kept when the option is replaced by an equal element
 * - It renders again when its children change, as a framework writing its own text can replace every child,
 *   and once more after frameworks have rendered, as its trigger can be connected after it, while its <u-listbox> is already rendered and syncs no more
 * - The number of selected options is rendered by CSS, in ::before, so it is translatable. With items directly before the button, the button only shows the number,
 *   and tells screen readers to navigate left to find them
 * - A selected radio is never removed, as a radio can not be unchecked by a click, and no event would tell a framework. aria-readonly is set on the element, as it is not allowed on an option
 * - It is hidden without child elements, so a listbox without items is never exposed. Inside a button it is never hidden. Its own host is shown until focus leaves it, so focus is not lost to <body>
 * - A checked option that is disabled is not selected, as it is not submitted with the form either. By attribute, as a disabled <fieldset> around does not count
 * - Items never get focus, as a screen reader only reads aria-activedescendant on the element with focus. So the items before the button are reached from the input inside the popover, and the other way around
 * - Which item is active is read from data-activedescendant on the items, and nothing is kept on the element
 * - ArrowLeft and ArrowRight follow direction: rtl from the computed style, so both the dir attribute and CSS count. Read only on those keys, as it can force a style recalculation
 * - A key on an active item of a trigger that it does not handle releases the trigger, and is left to <u-listbox>, so it opens, moves into the options, or lands in the input
 * - The item of a checkbox clicks the checkbox of its option, so the option decides. The item of the consumer is only clicked, so an <a> is followed and a <button> submits
 * - A removal is announced through the next active item, as a screen reader announcing the new active item would cut off aria-live. Written as aria-label for 300 ms,
 *   with the whole name, as aria-label replaces it, and not through ::before, as styles of the consumer can replace generated content. With no item left, it is written on the host
 * - Every click inside a <label> is prevented, so a click on an item does not also activate the control of the <label>
 *
 * Notes
 * - NOTE: The name intentionally goes stale: once written, it does not follow --sr-label when it changes
 * - NOTE: A removal is not announced while the host is named by aria-labelledby, which outranks the aria-label it is announced by
 * - NOTE: Nothing else is announced: not what is selected, not what is removed while no item is active, and nothing with a selected radio
 */

// NOTE: aria-activedescendant on a combobox pointing to an item outside its popup goes beyond the ARIA specification, which only allows the popup it controls.
// Screen readers do announce it, while only JAWS reads aria-controls
