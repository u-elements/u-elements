import {
	afterRender,
	ariaNotify,
	attachStyle,
	attr,
	customElements,
	declarativeShadowRoot,
	escCSS,
	getFocused,
	getInputLabel,
	getRoot,
	getText,
	IS_ANDROID,
	isBrowser,
	off,
	on,
	onMutation,
	prop,
	setValue,
	srText,
	UHTMLElement,
	useId,
} from "../utils";
import { syncHighlight } from "./highlight";
import {
	isLinked,
	onTriggerKey,
	UHTMLListboxContentElement,
} from "./u-listboxcontent";
import {
	ACTIVE,
	CSS_INPUT,
	EVENT_SYNC,
	getActiveDescendant,
	isButton,
	isInput,
	isTouch,
	setActiveDescendant,
	setFocus,
} from "./utils";

export {
	UHTMLListboxContentElement,
	UHTMLListboxContentShadowRoot,
	UHTMLListboxContentStyle,
} from "./u-listboxcontent"; // Re-exported, so consumers get both elements from one file

declare global {
	interface HTMLElementTagNameMap {
		"u-listbox": UHTMLListboxElement;
	}
}

let IS_PRESS = false; // When pressing, focus can move to a focusable element around
let TYPED = ""; // Typeahead text. Shared, as only one listbox has focus at a time
let TYPED_AT = 0; // When the last character was typed
const CSS_LIST = "ul,ol,menu" as "ul";
const EVENTS_DOCU = "pointerdown pointerup pointercancel contextmenu";
const EVENTS_ROOT = "focus blur click input keydown mousedown reset toggle"; // toggle does not bubble, but reaches the root in capture phase
const FALSE = "false";
const KEYS_MOVE = "ArrowDown ArrowUp End Home PageDown PageUp".split(" ");
const NOFILTER = "data-nofilter";
const SELECTED = "aria-selected";
const SKIP = new Set<UHTMLListboxElement>(); // Skip label clicks causing popover
const WARNED = new WeakSet<UHTMLListboxElement>(); // Warned about a missing label, so the warning is not repeated on every render

export const UHTMLListboxStyle = `:host(:not([hidden], [popover])) { display: block }`;
export const UHTMLListboxShadowRoot = declarativeShadowRoot(UHTMLListboxStyle);

/**
 * The `<u-listbox>` HTML element contains a `<ul>` of options: each `<li>` around a `<label>` with a checkbox or radio is an option, selected when checked, and each `<a>` in a `<li>` is an option that is followed instead of selected.
 * An `<input>` outside the `<ul>` filters the options, and a `<u-listboxcontent>` inside or directly before its `<button popovertarget>` or `<input>` displays what is selected.
 * No MDN reference available.
 */
export class UHTMLListboxElement extends UHTMLElement {
	_live?: ReturnType<typeof setTimeout> | number; // Pending announcement of hits
	_open?: boolean; // Open as of the last toggle event, undefined without popover. Not read from :popover-open, as a press outside closes the popover before its click arrives, and onClick must still see it as open to not open it again
	_options = new Set<HTMLElement>();
	_owners?: HTMLElement[]; // What was last set up as owners, to clean up the ones that no longer are. Never used to find the owners
	_root?: Document | ShadowRoot;
	_status = ""; // The text of the <output> when last rendered, to tell when it changes
	_unmutate?: ReturnType<typeof onMutation>; // Using underscore instead of private fields for backwards compatibility

	static get observedAttributes() {
		return ["id", "popover"]; // Using ES2015 syntax for backwards compatibility
	}

	constructor() {
		super();
		attachStyle(this, UHTMLListboxStyle);
	}
	connectedCallback() {
		this._open = this.popover ? this.matches(":popover-open") : undefined;
		this._root = getRoot(this);
		this._unmutate = onMutation(this, () => render(this), {
			attributeFilter: [SELECTED, NOFILTER, "checked", "disabled", "hidden"],
			attributes: true,
			characterData: true,
			childList: true,
			subtree: true,
		});

		on(this._root, EVENTS_ROOT, this, true); // Using capture phase to run before frameworks
	}
	attributeChangedCallback() {
		this._open = this.popover ? this.matches(":popover-open") : undefined;
		if (this._root) render(this);
	}
	disconnectedCallback() {
		// If markup is replaced by i.e. innerHTML,a new listbox with the same id connects before the old runs disconnectedCallback
		const next = this.id && this._root?.getElementById(this.id);
		const replaced = next !== this && next instanceof UHTMLListboxElement;

		if (this._root) off(this._root, EVENTS_ROOT, this, true);
		if (replaced)
			for (const el of getList(this)?.querySelectorAll(`[${ACTIVE}]`) || [])
				attr(el, ACTIVE, null);
		else {
			syncActive(this);
			syncOwners(this, false);
		}
		syncHighlight(this);
		clearTimeout(this._live);
		this._unmutate?.();
		this._unmutate = this._root = this._live = this._owners = undefined;
		this._options.clear();
	}
	handleEvent(e: Event) {
		if (e.defaultPrevented) return;
		if (e.type === "blur") setTimeout(onBlur, 0, this, e.target, IS_PRESS);
		else if (e.type === "click") onClick(this, e);
		else if (e.type === "focus") onFocus(this, e);
		else if (e.type === "input") onInput(this, e);
		else if (e.type === "keydown") onKeyDown(this, e as KeyboardEvent);
		else if (e.type === "mousedown") onMouseDown(this, e);
		else if (e.type === "reset") onReset(this);
		else if (e.type === "toggle") onToggle(this, e);
	}
}

const onBlur = (
	me: UHTMLListboxElement,
	blur: EventTarget | null,
	press: boolean,
) => {
	if (!me.contains(blur as Node) && !isOwner(me, blur)) return; // Something else was blurred
	const focus = getFocused(me) as HTMLElement;
	if (me._options.has(focus) || isOwner(me, focus)) return; // Enter still picks, so keep the active option
	if (!press && me._open && !me.contains(focus)) me.hidePopover();
	else syncActive(me); // No active option when focus is outside the controls and options, also when still inside, i.e. on a reset button
};

const onClick = (me: UHTMLListboxElement, event: Event) => {
	const el = event.target as HTMLInputElement | null;
	const button = el?.closest?.("button");

	if (isButton(me, button)) setFocus(button); // Safari does not focus a button on click, and the popover returns focus to where it was when it opened
	if (SKIP.has(me) && isOwner(me, el)) return event.preventDefault(); // Prevent toggle popover. Only the click a <label> forwards to its owner, as <u-listboxcontent> in the <label> clicks a checkbox to remove its item
	if (me._open === false && isInput(me, el))
		return me.showPopover({ source: el });

	const inside = me.contains(el);
	const skip = me._open && !inside && el?.closest?.("label")?.control; // Skip <label> clicks that will double toggle popover
	if (skip && !skip.contains(el) && isOwner(me, skip))
		return SKIP.add(me) && setTimeout(() => SKIP.delete(me));

	if (!inside) return;
	if (event.isTrusted && !isTouch()) {
		const focus = getFocused(me) as HTMLElement;
		const owners = getOwners(me);
		const refocus =
			me._options.has(focus) || !me.contains(focus) || owners.includes(focus); // The press moved focus to an option, to nothing, i.e. from a text, or to the list, i.e. from the title of a group. Focus on anything else inside is left alone
		const isSelecting = !!window.getSelection()?.toString(); // Text is being selected, which wins, as focus on an input clears the selection. The next key moves focus back to the owner
		if (refocus && !isSelecting) setFocus(owners[0]); // Only a click by the user moves focus, not by script, i.e. from <u-listboxcontent> or the consumer. Before forwarding and syncActive to ensure owner has focus
	}

	const child = el?.closest?.("li")?.firstElementChild;
	const option = !!child && child?.closest('[role="option"]');
	if (!option) return; // Not on an option, i.e. on the title of a group, a text, or a <li> around the <u-listbox>

	if (!child.contains(el)) return (child as HTMLElement).click?.(); // Forward if clicking outside <label> or <a>
	if (el === (child as HTMLLabelElement).control)
		afterRender(() => me._root && render(me)); // Follow what is checked once the consumer has handled the pick, as a framework can write checked past the patched setter, i.e. React when this file is loaded after it rendered the option
	if (me._open && option === child) return me.hidePopover(); // Always close on links
	if (me._open && el.type === "radio") return setTimeout(onRadio, 0, me, event);

	syncActive(me, option, event.isTrusted); // Continue from the clicked option. Not by script, as <u-listboxcontent> removes its active item by a click
};

const onRadio = (me: UHTMLListboxElement, event: Event) =>
	!event.defaultPrevented && me._open && me.hidePopover(); // After click, so consumer can prevent the pick of a radio

const onFocus = (me: UHTMLListboxElement, e: Event) => {
	const el = e.target as HTMLElement;
	if (me._options.has(el)) return syncActive(me, el); // Focus moved to an option, i.e. by a screen reader, so it is the active option until a key moves focus back to the owner
	if (!isOwner(me, el)) {
		const moved = me._open && !IS_PRESS && el === getFocused(me); // Firefox triggers a focus event on document when window regains focus
		return moved && !me.contains(el) && me.hidePopover(); // Focus moved on without a blur from an owner, i.e. when the owner was removed while it had focus, which only Chromium tells by a blur
	}
	if (!getList(me)?.querySelector(`[${ACTIVE}]`)) syncActive(me, true); // Start over when focus enters from outside, but keep the active option when focus returns, i.e. to the window
	syncOwners(me); // Setup in case new control has been rendered
	ariaNotify(); // Prepare for aria-live announcements
};

const onInput = (me: UHTMLListboxElement, { target: el }: Event) => {
	const input = isInput(me, el) ? el : undefined;
	const inside = me.contains(el as Node);
	const open = input && !inside && me._open === false;
	if (open) me.showPopover({ source: input }); // Text in an outside input opens, also without a keydown, i.e. Android keyboards, paste and dictation
	if (input || inside) render(me, input); // Only filtering or inside checkbox or radio
};

const onLive = (me: UHTMLListboxElement) => {
	if (!isInput(me, getFocused(me))) return; // Only announce while focus on input
	const count = me._options.size;
	const hits = `${count} ${srText(me, count === 1 ? "hit" : "hits")}`;
	ariaNotify(count ? hits : me._status || hits); // The text of the <output> while there are no options, i.e. "No results"
};

const onKeyDown = (me: UHTMLListboxElement, event: KeyboardEvent) => {
	const { altKey: a, ctrlKey: c, metaKey: m, target: el, key } = event;
	const input = isInput(me, el) ? el : null;

	if (a || c || m || key === "Tab" || key === "Shift") return; // Do not hijack
	if (event.isComposing || event.keyCode === 229) return; // Do not hijack composing. Chrome has isComposing false on the keydown starting a composition, but keyCode 229
	if (!me._options.has(el as HTMLElement) && !isOwner(me, el)) return; // Only keys on a control, or on an option that got focus, i.e. from a screen reader

	// Let <u-listboxcontent> directly before the control handle the key first, i.e. ArrowLeft leading to its items, and every key while one of them is active
	const prev = (el as Element).previousElementSibling;
	if (isLinked(me, prev) && onTriggerKey(prev, event)) {
		event.preventDefault(); // Handled, so prevent scroll, submit and typing
		return syncActive(me, true); // No active option while an item is active, and start over when released
	}

	const close = key === "Escape" && me._open;
	const typing = Date.now() - TYPED_AT < 500; // Still adding to the typeahead text
	const click = key === "Enter" || (key === " " && !input && !typing); // Space belongs to the text in an input or while typing
	const type = !click && key.length === 1 && !getInput(me); // Typeahead when there is no input to type in

	if (click || close || type) event.preventDefault(); // Prevent submit, double popover toggle, closing parent dialog or scroll on Space
	if (close) return me.hidePopover();
	if (type) TYPED = `${typing ? TYPED : ""}${key.toLowerCase()}`;
	if (type) TYPED_AT = Date.now(); // Before opening, so the match is the active option when the popover opens

	// Open and move focus inside
	if (me._open === false) {
		if (!click && key.length !== 1 && key !== "ArrowDown" && key !== "ArrowUp")
			return; // Only Enter, Space, a character or an arrow opens. Other keys belong to the control while closed
		me.showPopover({ source: el as HTMLElement });
		return setFocus(getInput(me)); // Right away, so a character typed on the button lands in the input. The active option is set on toggle
	}

	const owners = getOwners(me);
	setFocus(owners[0]); // Only the owner navigates, i.e. when focus is on an option, or on the button while there is an input
	const caret = input && (key === "Home" || key === "End"); // Move the caret in the input, while PageUp and PageDown have nothing to do there
	if (!click && !type && (caret || !KEYS_MOVE.includes(key))) return; // Leave all other keys, i.e. Tab, Escape and screen reader modifiers

	const opts = [...me._options];
	let active = opts.findIndex((opt) => opt.hasAttribute(ACTIVE));
	if (click) return event.repeat || opts[active]?.click();
	if (key === "ArrowDown") active = (active + 1) % opts.length;
	if (key === "ArrowUp") active = (active > 0 ? active : opts.length) - 1;
	if (key === "End" || key === "PageDown") active = opts.length - 1;
	if (key === "Home" || key === "PageUp") active = 0;
	if (type) active = opts.indexOf(getTyped(opts, active) as HTMLElement);

	if (!opts[active]) return; // No options showing or no match, so stay
	event.preventDefault(); // Prevent scroll and moving the caret
	syncActive(me, opts[active], false, owners);
};

const onMouseDown = (me: UHTMLListboxElement, event: Event) => {
	const el = event.target as Element | null;
	const inside = me.contains(el) && el !== getOwners(me)[0]; // Let a press on the owner place the caret or keep focus there, but not on the list while the input is the owner. Using mousedown instead of pointerdown to allow preceding click
	if (inside && isTouch()) event.preventDefault(); // Only by touch, where focus stays on the owner, so the virtual keyboard is kept. By mouse the press can select text, and the click moves focus back to the owner
};

// Tried once more after frameworks have rendered, before warning, as i.e. Angular writes id and popover on <u-listbox> before its <label> and <button> are connected, and can write the label of an <input> after the last render
const onUnnamed = (me: UHTMLListboxElement, list: HTMLElement) => {
	if (!me._root || attr(list, "aria-label") !== "") return; // Removed, or named by now
	const label = getLabel(me);
	if (label) prop(list, "ariaLabel", label);
	else if (!WARNED.has(me) && WARNED.add(me))
		console.warn("u-listbox: Missing label on <button>, <input> or list", me);
};

const onReset = (me: UHTMLListboxElement) =>
	afterRender(() => me._root && render(me)); // Any reset in the root, as an option or an outside input can belong to a form by the form attribute. Let browser render before updating state

const onToggle = (me: UHTMLListboxElement, event: Partial<ToggleEvent>) => {
	if (event.target !== me) return;
	me._open = me.popover ? event.newState === "open" : undefined; // Keep open state, see _open. Not a popover when the attribute was removed while open, as the toggle event of closing arrives after
	if (me._open) setFocus(getOwners(me)[0]); // Move focus to owner
	const input = me._open === false ? getInput(me) : null;
	if (input?.value && me.contains(input))
		setValue(input, "", "deleteContentBackward"); // Empty the input inside the popover, so it opens unfiltered. Dispatches input, so the consumer can follow, i.e. load options again. Never an input outside, as its text is the user's
	syncOwners(me); // Sync expanded on controls
	syncActive(me, true); // Start over when opening, and no active option when closed
};

const onPointer = (event: Partial<PointerEvent>) => {
	IS_PRESS = event.type === "pointerdown";
	isTouch(event); // Records whether the press is by touch, read later by both elements
};

const syncOwners = (
	me: UHTMLListboxElement,
	setup = true,
	owners = getOwners(me),
) => {
	const list = getList(me);
	const listId = list?.id ?? null; // Before useId, so an owner pointing to another list is not cleaned up
	const next = setup ? owners : [];
	const all = next.concat(me._owners || []); // Also check previous owners to clean up
	me._owners = next;

	for (const el of all) {
		const own = next.includes(el); // false for a previous owner to clean up
		const input = el.nodeName === "INPUT";
		const expanded = me._open !== false && (!input || !!me._options.size); // The input controls the list, which is hidden without options, while the button opens the popover, which still shows the <output>
		if (!own && attr(el, "aria-controls") !== listId) continue;
		if (!own) setActiveDescendant(el, null);
		if (el.nodeName === "BUTTON" || input) {
			attr(el, "aria-controls", own ? useId(list) : null);
			prop(el, "ariaExpanded", own ? `${expanded}` : null);
			prop(el, "role", own ? "combobox" : null);
		}
		if (input) {
			attr(el, "aria-autocomplete", own ? "list" : null); // The input filters the list, see https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
			attr(el, "enterkeyhint", own ? "done" : null);
			attr(el, "autocomplete", own ? "off" : null);
		}
	}
};

// next is the option to make active, or true to start over: the option with focus, the typeahead match, the first selected, otherwise the first option.
// force is true when the owner takes over from an active item of <u-listboxcontent>, i.e. when typing or clicking an option
const syncActive = (
	me: UHTMLListboxElement,
	next?: Element | true | null,
	force = false,
	owners = getOwners(me), // Passed when already found, as finding them scans the options
) => {
	const focus = getFocused(me) as HTMLElement;
	const focusOpt = me._options.has(focus) ? focus : null;
	const focusOwn = owners.includes(focus);
	const list = getList(me);
	const keep = force // The owner pointing outside the list, i.e. to an item of <u-listboxcontent>, keeps it while focus is on the owner or there, i.e. from a screen reader
		? null
		: owners.find((owner) => {
				const active = getActiveDescendant(owner);
				const activeHasFocus = !!active?.parentElement?.contains(focus); // On the owner, or in the <u-listboxcontent> of what it points to
				if (!active || list?.contains(active)) return false; // Points to nothing or to an option, so the owner is free. Not _options, as a filtered option is no longer there
				return owner === focus || activeHasFocus;
			});

	if (next === true) {
		const opts = [...me._options];
		next = focusOpt || getTyped(opts) || opts.find(isSelected) || opts[0];
	}
	const opt =
		!keep && (focusOpt || focusOwn) && me._open !== false ? next : null;
	for (const el of owners)
		if (el !== keep) setActiveDescendant(el, el === owners[0] ? opt : null); // Removes the attribute when no active option, and the mark from an item of <u-listboxcontent>. Only the owner points to it
	for (const el of list?.querySelectorAll(`[${ACTIVE}]`) || [])
		if (el !== opt) attr(el, ACTIVE, null); // Not looping _options, as the previous active option can be hidden by now. Only in the list, as a <u-listboxcontent> directly before the input inside has options too
	if (opt) attr(opt, ACTIVE, "");
	if (focusOwn) opt?.scrollIntoView?.({ block: "nearest" }); // Using ?. as JSDOM does not support scrollIntoView. NOTE: ARC complains about scrollable element not focusable if owner is not list, but we scroll to active element anyway
};

const render = (me: UHTMLListboxElement, typing?: HTMLInputElement) => {
	const prev = me._options; // To tell if the options showing change
	me._options = new Set();

	let active = false;
	let changed = false;
	let multiple = "";
	const list = getList(me);
	const filter = (attr(me, NOFILTER) ?? FALSE) === FALSE;
	const input = typing || getInput(me);
	const query = normalize(input?.value);
	const button = getButton(me);
	const owners = getOwners(me, input, button, list); // Found once, as finding the input scans the options

	for (const item of me.getElementsByTagName("li")) {
		const child = item.firstElementChild as HTMLElement | null;
		const control = (child as HTMLLabelElement)?.control as HTMLInputElement; // The checkbox or radio of an option
		const link = child?.nodeName === "A" ? (child as HTMLAnchorElement) : null;
		const parent = !item.previousElementSibling && item.parentElement;
		const option = control ? item : link;

		// Setup parent list at its first item, as items after a group return to a list that is already set up
		if (parent) {
			const group = parent !== list && parent.closest("li");
			const title = group && parent.previousElementSibling;
			if (title) attr(parent, "aria-labelledby", useId(title)); // Only groups, as the list can be named by the consumer
			prop(title, "ariaHidden", "true"); // Otherwise announced both as text in the list and as the name of the group
			prop(group, "hidden", true); // Initially hide groups
			prop(parent, "role", group ? "group" : "listbox");
		}

		// Setup item
		prop(item, "ariaSelected", control ? `${control.checked}` : null); // Firefox defaults to "selected" unless aria-selected="false" is set
		prop(item, "role", control ? "option" : "none");
		prop(link, "ariaSelected", FALSE); // Followed and never selected. Explicit, as Firefox defaults to "selected" unless aria-selected="false" is set
		prop(link, "role", "option");
		attr(control, "tabindex", "-1"); // tabindex makes ARC Toolkit not report interactive input
		prop(control, "inert", true);
		if (control) multiple ||= `${control.type === "checkbox"}`;
		if (option) {
			// biome-ignore format: check for hidden
			const hide = child?.hidden || control?.disabled || (filter && !!query && !normalize(item.textContent).includes(query));
			attr(option, "tabindex", "-1");
			prop(item, "hidden", !!hide); // Only on options, so the consumer can hide any other <li>
			if (!hide) {
				me._options.add(option);
				active ||= option.hasAttribute(ACTIVE);
				changed ||= !prev.has(option);
				// biome-ignore format: keep the loop readable
				for (let p = item.parentElement; p && p !== list && p !== me; p = p.parentElement)
					prop(p, "hidden", false); // Show everything around a visible option. Never outside <u-listbox>, i.e. from an option that is not in the list
			}
		} else {
			const group = item.lastElementChild;
			if (group?.matches(CSS_LIST) && !group.childElementCount)
				prop(item, "hidden", true); // A group without items has no first item to hide it from
		}
	}

	const count = me._options.size;
	const output = me.querySelector("output"); // An optional <output> is the text for when there are no options
	const status = getText(output);
	prop(output, "ariaLive", "off");
	prop(output, "hidden", !!count);

	if (list) {
		attr(list, "tabindex", input || me.popover ? "-1" : "0");
		prop(list, "ariaMultiSelectable", IS_ANDROID ? null : multiple || FALSE); // Android TalkBack does not fully support aria-multiselectable
		prop(list, "hidden", !count);

		// biome-ignore format: check for name
		if (!attr(list, "aria-label") && !attr(list, "aria-labelledby")) { // Tried again while empty, as a framework can connect the list before the button, input or label it is named by, i.e. Angular
			const label = getLabel(me, button, input);
			if (!label && attr(list, "aria-label") === "") afterRender(() => onUnnamed(me, list)); // Also missing in the previous render
			prop(list, "ariaLabel", label);
		}
	}

	const statusChange = !count && status !== me._status;
	const optsChange = changed || prev.size !== count;
	if (typing || ((statusChange || optsChange) && input === getFocused(me)))
		me._live = setTimeout(onLive, 500, me, clearTimeout(me._live)); // Announce when typing pauses, and when the options showing or the text of the <output> change while focus is in the input, i.e. when the consumer renders results from an API
	me._status = status;

	syncHighlight(me, query, me._options);
	syncOwners(me, true, owners); // Also while typing, as the input is collapsed while no options are showing
	if (typing || !active) syncActive(me, true, !!typing, owners); // Start over when typing or when active is hidden. Typing takes over from an active item of <u-listboxcontent>
	if (!typing)
		me.dispatchEvent(new CustomEvent(EVENT_SYNC, { composed: true })); // Sync u-listboxcontent
	me._unmutate?.takeRecords();
};

// Text to match, as it reads: any case, and spaces and line breaks as one space, as a <label> can run over several lines in the markup
const normalize = (text = "") => text.replace(/\s+/g, " ").trim().toLowerCase();
const isSelected = (opt: Element) => attr(opt, SELECTED) === "true";
const isOwner = (me: UHTMLListboxElement, v: unknown): v is HTMLElement =>
	!!v && (isInput(me, v) || getList(me) === v || isButton(me, v));

const getButton = (me: UHTMLListboxElement) => {
	const id = escCSS(me.id);
	const css = `button[popovertarget="${id}"]:not([id="${id}"] button)`;
	return (id && me.popover && me._root?.querySelector(css as "button")) || null; // Only a button when popover
};

// The <input> filtering the options: the one inside, otherwise the trigger when it is an <input list>
const getInput = (me: UHTMLListboxElement): HTMLInputElement | null => {
	const input = me.querySelector(CSS_INPUT); // Not in an option, i.e. the checkbox or radio, or a hidden input next to it. A <li> around <u-listbox> is the consumer's. Checking type first, as it skips the options without walking up from each
	if (input) return input;
	const id = escCSS(me.id);
	const css = `input[list="${id}"]:not([id="${id}"] input)`;
	return (id && me._root?.querySelector(css as "input")) || null;
};

// The list of the options: the first list, also while it has no options, so it is still hidden and pointed to, i.e. while the consumer loads them from an API
const getList = (me: UHTMLListboxElement) => me.querySelector(CSS_LIST);

// The name of the list: the label of the button, otherwise its text, otherwise the label of the input, otherwise of the <u-listbox>
const getLabel = (
	me: UHTMLListboxElement,
	button = getButton(me),
	input = getInput(me),
) => getInputLabel(button || input || me) || getText(button);

// The elements that can have focus while picking, in order: the first is the owner, that points to the active option
const getOwners = (
	me: UHTMLListboxElement,
	input = getInput(me),
	button = getButton(me),
	list = getList(me),
) => [input, button, list].filter(Boolean) as HTMLElement[];

// The typeahead match, searching from the active option and around
const getTyped = (opts: HTMLElement[], active = -1) => {
	if (!TYPED || Date.now() - TYPED_AT > 500) return; // Nothing typed lately. Also checking TYPED, as a clock near 0 is within 500 ms of TYPED_AT before anything is typed
	const same = TYPED === TYPED[0].repeat(TYPED.length);
	const text = same ? TYPED[0] : TYPED;
	const from = Math.max(0, active + (same ? 1 : 0)); // Otherwise stay on the active option while it still matches
	return [...opts.slice(from), ...opts.slice(0, from)].find((opt) =>
		normalize(opt.textContent).startsWith(text),
	);
};

// Defined here, as <u-listboxcontent> looks up its <u-listbox> when it upgrades, and this file is evaluated last of the two
customElements.define("u-listbox", UHTMLListboxElement);
customElements.define("u-listboxcontent", UHTMLListboxContentElement);

// Only patch when this copy of the class is the one defined, so a package loaded twice patches once
if (isBrowser() && customElements.get("u-listbox") === UHTMLListboxElement) {
	const proto = HTMLInputElement.prototype;
	const check = Object.getOwnPropertyDescriptor(proto, "checked");
	const value = Object.getOwnPropertyDescriptor(proto, "value");
	const getMe = (me: Node | null): UHTMLListboxElement | null =>
		me instanceof UHTMLListboxElement ? me : me && getMe(me.parentElement);

	on(document, EVENTS_DOCU, onPointer, true); // Once for all listboxes, as IS_PRESS is shared. Ends on contextmenu too, as the native menu swallows pointerup on macOS
	if (check)
		Object.defineProperty(proto, "checked", {
			...check,
			set(next) {
				check.set?.call(this, next);
				const li = this.closest("li");
				if (li?.getAttribute("role") === "option" && getMe(this))
					attr(li, SELECTED, `${this.checked}`); // Sync li[role="option"] with inside input.checked
			},
		});

	if (value)
		Object.defineProperty(proto, "value", {
			...value,
			set(next) {
				value.set?.call(this, next);
				const id = this.getAttribute("list");
				const me = getMe((id && getRoot(this).getElementById(id)) || this);
				if (me) return me._root && isInput(me, this) && render(me); // React updates input.value directly
			},
		});
}

// SPECIFICATION:
// <u-listbox> contains list elements with <li> elements in potentially nested lists
// NOTE: Only one outermost list is supported. More lists that are not nested is misuse, and left to the consumer
// The outermost list itself has role="listbox", the inner are role="group" with a connected title
// The name of a group is owned by <u-listbox>: the element right before its list is the title, written as aria-labelledby, replacing any the consumer has set. Only a group without a title is left as the consumer named it
// Showing and hiding a group is owned by <u-listbox> too: the <li> around a group is shown while any of its options is showing, and hidden otherwise, replacing any hidden the consumer has set
// A group without items is hidden too, when its list is the last element in its <li>, i.e. when the consumer has removed its options
// The name of the list is written once as aria-label, from the label or text of the <button popovertarget>, otherwise the input, otherwise the <u-listbox>, and is left alone when the consumer has set aria-label or aria-labelledby
// NOTE: The name intentionally goes stale: it does not follow a label that changes, or a button or label rendered after the list. Such markup is lacking from the start, so the consumer names the list instead
// The <li> elements can contain <a> or <label><input type="radio|checkbox"> to create options
// NOTE: A <label> is not checked to have a checkbox or radio as its control. Any other control is misuse, and left to the consumer
// NOTE: required on the checkbox or radio of an option is not supported. The control is inert, so the browser can not move focus to it or show its message, and the form is then not submitted, without telling why. Validation is left to the consumer
// The filter input is the first <input> inside <u-listbox> that is not a checkbox or radio and not inside a <li>, before or after the list, otherwise an <input list="my-id"> outside pointing to <u-listbox id="my-id">
// NOTE: An <input> inside a <li> is never the filter input, as it is the checkbox or radio of an option, or belongs to it. Any other <input> inside, i.e. a "Select all" checkbox or a second text input, never filters
// With the popover attribute, a <button popovertarget> or an <input list> outside the <u-listbox> opens and closes it
// NOTE: Only one element outside can open a <u-listbox>: one <button popovertarget> or one <input list>. Two combinations are not supported, and left to the consumer:
// - More than one <button popovertarget>, or more than one <input list>, pointing to the same <u-listbox>, as only the first is set up as its combobox
// - Both a <button popovertarget> and an <input list> outside, pointing to the same <u-listbox>
// NOTE: Both an inside and an outside <input> is not supported either. The inside <input> is then the filter input
// popover="manual" is not supported, as closing on a press outside is left to the browser, which only does so for popover and popover="auto"
// If <u-listbox> has no connected text filter input, and is not a popover, the list follows the pattern https://www.w3.org/WAI/ARIA/apg/patterns/listbox/
// If <u-listbox> has a connected text filter input or is a popover, it follows the pattern https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
//
// SHOWING:
// An option is hidden when its <label> or <a> is hidden, its <input> is disabled, or it is without what is typed in the filter input, unless data-nofilter
// Hiding is written as hidden on the <li> of the option, while hidden on any other <li> is left to the consumer, except the <li> around a group
// The list is hidden while no options are showing, and an optional <output> is only shown then, as the text for when there are no options
//
// PICK:
// A click on an option picks it: a checkbox is toggled and keeps the popover open, while a radio or a link closes it. The consumer can prevent the click on a checkbox or radio to reject the pick
// What is checked is read again after the consumer has handled the click, as a framework can write checked without the patched setter, without an event and without a mutation
//
// ANNOUNCE:
// The number of options showing is announced 500 ms after the input is typed in, and after the options showing change while focus is in the input, i.e. when the consumer renders results from an API
// While no options are showing, the text of the <output> is announced instead, and again when it changes
//
// FOCUS:
// The owner has focus while picking, and is the only element with aria-activedescendant: the filter input, otherwise the <button popovertarget> if popover, otherwise the list
// The active option has data-activedescendant, and the owner always points to it while the owner has focus and options are showing
// aria-expanded on the <button popovertarget> follows the popover. On the input it also is false while no options are showing, as the list it controls is then hidden
// The active option starts as the option with focus, otherwise the first selected option, otherwise the first option. Arrow keys and clicks move it from there
// It starts over when focus enters from outside, the popover opens, the input is typed in, or the active option is no longer showing
// No option is active when focus is outside the controls and options, the popover is closed, or no options are showing
// Options never need focus, but can get it from a screen reader, and are then active until a key moves focus back to the owner
// A press by mouse moves focus like the browser does, i.e. to the option, so text in the <u-listbox> can be selected. The click then moves focus back to the owner,
// unless text is selected by then, as focus on an input clears the selection. Focus then stays where it is until a key moves it back to the owner
// Focus the press moved to another control inside is left there, i.e. on a reset button
// A press by touch never moves focus, also not to the list while the input is the owner, so the virtual keyboard is kept
// A press never closes the popover by the focus it moves, as closing on a press outside is left to the browser
// A <u-listboxcontent> directly before the input or the <button popovertarget> can make one of its items active instead, by pointing the same element to it.
// The element then keeps pointing to the item, and no option is active, until <u-listboxcontent> releases it, focus leaves, the input is typed in, or an option is clicked
//
// ENTER:
// Enter on the owner opens the popover or picks the active option, and never submits a form around it, also when no options are showing
// NOTE: Ctrl or Cmd with Enter on the active link does nothing for now, as modifiers are left alone. Opening it in a new tab would need a click with the same modifiers, and window.open as fallback, as WebKit follows a modified click made by script in the same tab
//
// TYPEAHEAD:
// Without a filter input, typing moves the active option to the next option starting with what is typed, like <select>
// Characters typed within 500 ms add up, and the same character repeated steps through the options starting with it
// Space is part of the text while typing, and typing on a closed <button popovertarget> opens with the match as the active option
//
// CLEAR:
// When the popover closes, a filter input inside it is emptied with an input event, so it opens unfiltered and the consumer can follow
// A filter input outside the <u-listbox> is never emptied, as its text is the user's. Neither is an input inside a <u-listbox> without popover
// NOTE: A clear button is left to the consumer. Any <button type="reset"> resets its form like normal, and <u-listbox> follows the reset
//
// KEYS:
// Arrow keys, PageUp and PageDown move the active option. Home and End do too, except in the input, where they move the caret
// Space picks like Enter, except in the input and while typing, where it is text
// Enter, Space, arrow down, arrow up or a character opens a closed popover, while Escape or focus moving out closes it, emptying an input inside it
// Keys with Alt, Ctrl or Cmd, and keys while composing, are left alone
// Every other key on the input or the <button popovertarget> is first given to the <u-listboxcontent> directly before it.
// When it handles the key, the key is prevented and left alone here
