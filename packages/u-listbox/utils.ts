// biome-ignore format: next-line
import { attr, escCSS, getFocused, getRoot, IS_BROWSER, on, useId } from "../utils";

export const ACTIVE = "data-activedescendant"; // On the active option or item, for styling, as it does not have focus
export const ACTIVEDESCENDANT = "aria-activedescendant"; // On the element with focus, pointing to the active option or item
export const EVENT_KEY = "u-listboxcontent-key";
export const EVENT_SYNC = "u-listboxcontent-sync";
export const CONTROLS = "aria-controls";
let IS_TOUCH = false;

// biome-ignore format: Updated on every pointerdown, as device can mode
if (IS_BROWSER) on(document, "pointerdown", (e: Partial<PointerEvent>) => (IS_TOUCH = e.pointerType === "touch"), { capture: true, passive: true });

// biome-ignore format: Chrome has isComposing:false and keyCode:229 on composition
export const isKeyIgnore = (e:KeyboardEvent) => e.altKey || e.ctrlKey || e.metaKey || e.key === "Tab" || e.key === "Shift" || e.isComposing || e.keyCode === 229;
export const isTouch = () => IS_TOUCH;
export const isInput = (el: unknown) =>
	(el as Node)?.nodeName === "INPUT" ? (el as HTMLInputElement) : null;
export const isActive = (opt: Node) => (opt as Element)?.hasAttribute?.(ACTIVE);
export const isSource = (me: HTMLElement, el?: EventTarget | null) =>
	me === el || (me.id && me.id === (el as Element)?.getAttribute?.(CONTROLS))
		? (el as HTMLElement)
		: null;

type Rooted = HTMLElement & { _root?: Document | ShadowRoot }; // _root is kept while disconnecting, when a detached element has no root of its own
export const getSources = (me: Rooted) => [
	me,
	...(me.id && me._root
		? me._root.querySelectorAll<HTMLElement>(
				`[aria-controls="${escCSS(me.id)}"]`,
			)
		: []),
];

export const getControl = (source?: Element | null) => {
	const id = source?.getAttribute(CONTROLS);
	return (id && getRoot(source as Element).getElementById(id)) || null;
};

export const syncActive = (me: Rooted, next?: Element | null) => {
	const nextId = useId(next);
	const prevId = attr(me, ACTIVEDESCENDANT);
	if (!prevId && !nextId) return;
	const prev = prevId
		? (me._root || getRoot(me)).getElementById(prevId) ||
			me.querySelector(`[${ACTIVE}]`) // Inside me while detached, where the root can not find it
		: null;
	prev?.removeAttribute(ACTIVE);
	for (const el of getSources(me)) attr(el, ACTIVEDESCENDANT, nextId);
	if (next) attr(next, ACTIVE, "");
	isSource(me, getFocused(me)) && next?.scrollIntoView?.({ block: "nearest" });
};
