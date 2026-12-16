import { attr, getRoot, isBrowser, on } from "../utils";

// Shared by <u-listbox> and <u-listboxcontent>, as they must agree on what they write on the same elements,
// and on which <input> and <button> belong to a <u-listbox>.
// Taking the <u-listbox> as a plain element, so this file imports from neither of them

export const ACTIVE = "data-activedescendant"; // On the active option or item, for styling, as it does not have focus
export const ACTIVEDESCENDANT = "aria-activedescendant"; // On the element with focus, pointing to the active option or item
export const EVENT_KEY = "u-listboxcontent-key";
export const EVENT_SYNC = "u-listboxcontent-sync";
export const CONTROLS = "aria-controls";

// Whether the last press was by touch. Updated on every pointerdown, as the same device can switch between touch and mouse, and read by both elements
let IS_TOUCH = false;
export const isTouch = () => IS_TOUCH;
const onTouch = (e: Partial<PointerEvent>) =>
	(IS_TOUCH = e.pointerType === "touch");
if (isBrowser())
	on(document, "pointerdown", onTouch, { capture: true, passive: true });

export const isSource = (me: HTMLElement, el: unknown) =>
	me === el || me.id === (el as Element)?.getAttribute?.(CONTROLS)
		? (el as HTMLElement)
		: null;

export const getControlsElement = (source?: Element | null) => {
	const id = source && attr(source, "aria-controls");
	return (id && source && getRoot(source).getElementById(id)) || null;
};
