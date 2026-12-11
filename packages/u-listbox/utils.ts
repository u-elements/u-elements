import { attr, getRoot, useId } from "../utils";

// Shared by <u-listbox> and <u-listboxcontent>, as they must agree on what they write on the same elements,
// on the event between them, and on which <input> and <button> belong to a <u-listbox>.
// Taking the <u-listbox> as a plain element, so this file imports from neither of them

export const ACTIVE = "data-activedescendant"; // On the active option or item, for styling, as it does not have focus
export const ACTIVEDESCENDANT = "aria-activedescendant"; // On the element with focus, pointing to the active option or item
export const EVENT_SYNC = "u-listboxcontent-sync"; // Internal event from <u-listbox> to every <u-listboxcontent> in its root, intentionally undocumented

// The input filtering inside: the first one to type text in, and not in an option, i.e. the checkbox or radio, or a hidden input next to it. A <li> around <u-listbox> is the consumer's
export const CSS_INPUT =
	'input:not([type="checkbox"],[type="radio"],:scope li input)' as "input";

// Whether the last press was by touch. Updated by <u-listbox> on pointerdown, once for every listbox, and read by both elements
let IS_TOUCH = false;
export const isTouch = (e?: Partial<PointerEvent>) => {
	if (e?.type === "pointerdown") IS_TOUCH = e.pointerType === "touch";
	return IS_TOUCH;
};

export const setFocus = (el: unknown) =>
	el instanceof HTMLElement && el.focus({ focusVisible: true });

// The element the host points to by aria-activedescendant: an option of <u-listbox>, or an item of <u-listboxcontent>
export const getActiveDescendant = (host: Element) => {
	const id = attr(host, ACTIVEDESCENDANT);
	return (id && getRoot(host).getElementById(id)) || null;
};

// Points the host to the element, and moves data-activedescendant from what it pointed to before, so only one element is marked
// whichever of <u-listbox> and <u-listboxcontent> takes over. Without an element, the host points to nothing
export const setActiveDescendant = (host: Element, el?: Element | null) => {
	const prev = getActiveDescendant(host);
	if (prev && prev !== el) attr(prev, ACTIVE, null);
	if (el) attr(el, ACTIVE, "");
	attr(host, ACTIVEDESCENDANT, useId(el));
};

// The input filtering: the one inside, otherwise an <input list> outside.
// Only the first inside, so any other input inside, i.e. a "Select all" checkbox, never filters
export const isInput = (me: HTMLElement, v: unknown): v is HTMLInputElement =>
	(v as Node)?.nodeName === "INPUT" &&
	(me.contains(v as Node)
		? me.querySelector(CSS_INPUT) === v
		: !!me.id && attr(v as Element, "list") === me.id);

// biome-ignore format: The button opening the popover, so only when popover, and never a button inside it, i.e. one closing it
export const isButton = (me: HTMLElement, v: unknown): v is HTMLButtonElement =>
	(v as Node)?.nodeName === "BUTTON" && !!me.id && !!me.popover && !me.contains(v as Node) && attr(v as Element, "popovertarget") === me.id;
