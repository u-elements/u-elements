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
import { version } from "./package.json";
import { syncHighlight } from "./u-listbox-highlight";
import { UHTMLListboxContentElement } from "./u-listboxcontent";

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

// SPECIFICATION:
// <u-listbox> contains list elements with <li> elements in potentially nested lists
// NOTE: Only one outermost list is supported. More lists that are not nested is misuse, and left to the consumer
// The outermost list itself has role="listbox", the inner are role="group" with a connected title
// The name of a group is owned by <u-listbox>: the element right before its list is the title, written as aria-labelledby, replacing any the consumer has set. Only a group without a title is left as the consumer named it
// Showing and hiding a group is owned by <u-listbox> too: the <li> around a group is shown while any of its options is showing, and hidden otherwise, replacing any hidden the consumer has set
// The name of the list is written once as aria-label, from the label or text of the <button popovertarget>, otherwise the input, otherwise the <u-listbox>, and is left alone when the consumer has set aria-label or aria-labelledby
// NOTE: The name intentionally goes stale: it does not follow a label that changes, or a button or label rendered after the list. Such markup is lacking from the start, so the consumer names the list instead
// The <li> elements can contain <a> or <label><input type="radio|checkbox"> to create options
// NOTE: A <label> is not checked to have a checkbox or radio as its control. Any other control is misuse, and left to the consumer
// NOTE: required on the checkbox or radio of an option is not supported. The control is inert, so the browser can not move focus to it or show its message, and the form is then not submitted, without telling why. Validation is left to the consumer
// The filter input is the first <input> not inside a <li>, otherwise an <input list="my-id"> pointing to <u-listbox id="my-id">
// NOTE: Any other <input> than one to type text in, outside the <li> elements, is misuse, and left to the consumer
// With the popover attribute, a <button popovertarget> or an <input list> outside the <u-listbox> opens and closes it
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
//
// ANNOUNCE:
// The number of options showing is announced 500 ms after the input is typed in, and after the options showing change while focus is in the input, i.e. when the consumer renders results from an API
// While no options are showing, the text of the <output> is announced instead, and again when it changes
//
// FOCUS:
// The owner has focus while picking, and is the only element with aria-activedescendant: the filter input, otherwise the <button popovertarget> if popover, otherwise the list
// The active option has data-activedescendant, and the owner always points to it while the owner has focus and options are showing
// The active option starts as the option with focus, otherwise the first selected option, otherwise the first option. Arrow keys and clicks move it from there
// It starts over when focus enters from outside, the popover opens, the input is typed in, or the active option is no longer showing
// No option is active when focus is outside the controls and options, the popover is closed, or no options are showing
// Options never need focus, but can get it from a screen reader, and are then active until a key moves focus back to the owner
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
// A <button type="reset"> directly after the filter input is its clear button, also when the input is outside the <u-listbox>. Its content and name are left to the consumer
// It is hidden while the input is empty, readonly or disabled. A click empties the input with an input event, moves focus to the input, and never resets a form around it
// The popover is left as it was: open when it was open, also when the press on a clear button outside it closed it, and closed when it was closed
// It is not a tab stop and is hidden from screen readers, except when Tab moves focus to it from an input with text, until it loses focus again
// NOTE: Any other <button type="reset"> resets its form like normal, and <u-listbox> follows the reset
//
// KEYS:
// Arrow keys, PageUp and PageDown move the active option. Home and End do too, except in the input, where they move the caret
// Space picks like Enter, except in the input and while typing, where it is text
// Enter, Space, arrow down, arrow up or a character opens a closed popover, while Escape or focus moving out closes it
// Keys with Alt, Ctrl or Cmd, and keys while composing, are left alone

const VERSION = `_uListbox${version}` as const; // Resolve programmatic input.value changes with multi-version support
const VERSIONS = (isBrowser() ? window : {}) as Record<typeof VERSION, boolean>;

let IS_PRESS = false;
let IS_TOUCH = false;
let TYPED = ""; // Typeahead text. Shared, as only one listbox has focus at a time
let TYPED_AT = 0; // When the last character was typed
const ACTIVE = "data-activedescendant"; // On the active option, for styling, as the option does not have focus. Also how the active option is found again
const SYNC = "u-listboxcontent-sync"; // Internal events to <u-listboxcontent>, intentionally undocumented
const FOCUS = "u-listboxcontent-focus";
const EVENTS_ROOT = `focus blur click input keydown mousedown reset`;
const EVENTS_SELF = "toggle";
const EVENTS_DOCU = "pointerdown pointerup pointercancel contextmenu";
const FALSE = "false";
const KEYS_MOVE = "ArrowDown ArrowUp End Home PageDown PageUp".split(" ");
const NOFILTER = "data-nofilter";
const SELECTED = "aria-selected";
const SKIP = new Set<UHTMLListboxElement>(); // Skip label clicks and clear button causing popover

export const UHTMLListboxStyle = `:host(:not([hidden], [popover])) { display: block }`;
export const UHTMLListboxShadowRoot = declarativeShadowRoot(UHTMLListboxStyle);

/**
 * The `<u-listbox>` HTML element contains a `<ul>` of options: each `<li>` around a `<label>` with a checkbox or radio is an option, selected when checked, and each `<a>` in a `<li>` is an option that is followed instead of selected.
 * An `<input>` outside the `<ul>` filters the options, and a `<u-listboxcontent>` inside or directly before its `<button popovertarget>` or `<input>` displays what is selected.
 * No MDN reference available.
 */
export class UHTMLListboxElement extends UHTMLElement {
	_items: HTMLCollectionOf<HTMLLIElement>;
	_live?: ReturnType<typeof setTimeout> | number; // Pending announcement of hits
	_open?: boolean; // Used when popover
	_options = new Set<HTMLElement>();
	_root?: Document | ShadowRoot;
	_status = ""; // The text of the <output> when last rendered, to tell when it changes
	_unmutate?: ReturnType<typeof onMutation>; // Using underscore instead of private fields for backwards compatibility

	static get observedAttributes() {
		return ["popover"]; // Using ES2015 syntax for backwards compatibility
	}

	constructor() {
		super();
		this._items = this.getElementsByTagName("li");
		attachStyle(this, UHTMLListboxStyle);
	}
	connectedCallback() {
		this._open = this.popover ? this.matches(":popover-open") : undefined;
		this._root = getRoot(this);
		this._unmutate = onMutation(this, render, {
			attributeFilter: [SELECTED, NOFILTER, "checked", "disabled", "hidden"],
			attributes: true,
			characterData: true,
			childList: true,
			subtree: true,
		});

		on(this._root, EVENTS_ROOT, this, true); // Using capture phase to run before frameworks
		on(this, EVENTS_SELF, this);
	}
	attributeChangedCallback() {
		this._open = this.popover ? this.matches(":popover-open") : undefined;
		if (this._root) render(this); // Only render after connected
	}
	disconnectedCallback() {
		const next = this.id && this._root?.getElementById(this.id);
		const replaced = next !== this && next instanceof UHTMLListboxElement; // A new listbox with the same id owns the button and outside input by now, as Chromium and WebKit connect it before disconnecting this one when markup is replaced, i.e. by innerHTML

		if (this._root) off(this._root, EVENTS_ROOT, this, true);
		if (replaced)
			for (const el of this.querySelectorAll(`[${ACTIVE}]`))
				attr(el, ACTIVE, null);
		else {
			syncActive(this);
			syncOwners(this, false);
			syncClear(this, getInput(this), false);
		}
		syncHighlight(this);
		off(this, EVENTS_SELF, this);
		clearTimeout(this._live);
		this._unmutate?.();
		this._unmutate = this._root = this._live = undefined;
		this._options.clear();
	}
	handleEvent(event: Event) {
		if (event.defaultPrevented) return;
		if (event.type === "blur") setTimeout(onBlur, 0, this, event.target);
		else if (event.type === "click") onClick(this, event);
		else if (event.type === "focus") onFocus(this, event);
		else if (event.type === "input") onInput(this, event);
		else if (event.type === "keydown") onKeyDown(this, event as KeyboardEvent);
		else if (event.type === "mousedown") onMouseDown(this, event);
		else if (event.type === "reset") onReset(this);
		else if (event.type === "toggle") onToggle(this, event);
	}
}

const onBlur = (me: UHTMLListboxElement, blur: EventTarget | null) => {
	const clear = isClear(me, blur);
	if (!isInside(me, blur) && !isOwner(me, blur) && !clear) return; // Something else was blurred
	if (clear) syncClear(me); // No longer a tab stop
	const focus = getFocused(me);
	if (isOption(me, focus) || isOwner(me, focus)) return; // Enter still picks, so keep the active option
	if (!IS_PRESS && me._open && !isInside(me, focus) && !isClear(me, focus))
		me.hidePopover(); // Stays open while focus is on a clear button outside the popover
	else syncActive(me); // No active option when focus is outside the controls and options, also when still inside, i.e. on a reset button
};

const onClick = (me: UHTMLListboxElement, event: Event) => {
	const el = event.target as HTMLInputElement | null;
	const button = el?.closest?.("button");
	if (isClear(me, button)) {
		const input = button?.previousElementSibling as HTMLInputElement;
		event.preventDefault(); // Prevent the reset of a form around
		if (input.readOnly || input.disabled) return;
		input.focus(); // First, so the clear button does not have focus when it is hidden
		SKIP.add(me); // A clear is not typing, so a closed popover stays closed
		setValue(input, "", "deleteContentBackward"); // Dispatches input, so the options are filtered again, and the consumer can load options again
		SKIP.delete(me);
		if (me._open && !me.matches(":popover-open"))
			me.showPopover({ source: input }); // The press closed the popover, when the clear button is outside it
		return;
	}
	if (isButton(me, button)) button.focus(); // Safari does not focus a button on click, and the popover returns focus to where it was when it opened
	if (SKIP.has(me)) return event.preventDefault(); // Prevent toggle popover
	if (me._open === false && isInput(me, el))
		return me.showPopover({ source: el });

	const inside = isInside(me, el);
	const skip = me._open && !inside && el?.closest?.("label")?.control; // Skip <label> clicks that will double toggle popover
	if (skip && !isInside(skip, el) && isOwner(me, skip))
		return SKIP.add(me) && setTimeout(() => SKIP.delete(me));

	const child = inside && el?.closest?.("li")?.firstElementChild;
	const option = !!child && child?.closest('[role="option"]');
	if (!option) return; // Not on an option, i.e. on the title of a group, a text, or a <li> around the <u-listbox>

	const focus = getFocused(me);
	const refocus = isOption(me, focus) || !isInside(me, focus);
	if (!IS_TOUCH && event.isTrusted && refocus) getOwners(me)[0]?.focus(); // Only a click by the user moves focus, not by script, i.e. from <u-listboxcontent> or the consumer. Before forwarding and syncActive to ensure owner has focus

	if (!isInside(child, el)) return (child as HTMLElement).click?.(); // Forward if clicking outside <label> or <a>
	if (me._open && option === child) return me.hidePopover(); // Always close on links
	if (me._open && el.type === "radio")
		return setTimeout(
			() => !event.defaultPrevented && me._open && me.hidePopover(),
		); // After listener, so consumer can prevent the pick of a radio

	syncActive(me, option); // Continue from the clicked option
};

const onFocus = (me: UHTMLListboxElement, { target: el }: Event) => {
	if (isOption(me, el)) return syncActive(me, el); // Focus moved to an option, i.e. by a screen reader, so it is the active option until a key moves focus back to the owner
	if (!isOwner(me, el)) return;
	if (!me.querySelector(`[${ACTIVE}]`)) syncActive(me, true); // Start over when focus enters from outside, but keep the active option when focus returns, i.e. to the window
	syncOwners(me); // Setup in case new control has been rendered
	syncClear(me); // Also a clear button rendered later, as one outside <u-listbox> does not cause a render
	ariaNotify(); // Prepare for aria-live announcements
};

const onInput = (me: UHTMLListboxElement, { target: el }: Event) => {
	const input = isInput(me, el);
	const inside = isInside(me, el);
	if (!input && !inside) return; // Only the input filtering, also when outside, and the checkbox or radio of an option
	if (input && !inside && me._open === false && !SKIP.has(me))
		me.showPopover({ source: el }); // Text in an outside input opens, also without a keydown, i.e. Android keyboards, paste and dictation. Not when emptied by its clear button
	render(me, el);
};

const onLive = (me: UHTMLListboxElement) => {
	if (!isInput(me, getFocused(me))) return; // Only announce while focus on input
	const count = me._options.size;
	const hits = `${count} ${srText(me, count === 1 ? "hit" : "hits")}`;
	ariaNotify(count ? hits : me._status || hits); // The text of the <output> while there are no options, i.e. "No results"
};

const onKeyDown = (me: UHTMLListboxElement, event: KeyboardEvent) => {
	const { altKey: a, ctrlKey: c, metaKey: m, target: el, key } = event;
	if (key === "Tab" && !a && !c && !m && !event.shiftKey && isInput(me, el)) {
		const clear = el.nextElementSibling as HTMLElement | null;
		if (!clear || !el.value || !isClear(me, clear)) return;
		if (!clear.clientHeight || !clear.clientWidth) return; // Hidden by the consumer
		event.preventDefault(); // Moving focus to the clear button instead
		attr(clear, "aria-hidden", FALSE); // Let screen readers announce it, as it gets focus
		attr(clear, "tabindex", "0"); // Otherwise Safari moves focus back to the input on the next Tab
		return clear.focus({ focusVisible: true } as FocusOptions);
	}
	if (a || c || m || key === "Tab" || key === "Shift") return; // Do not hijack
	if (event.isComposing || event.keyCode === 229) return; // Do not hijack composing. Chrome has isComposing false on the keydown starting a composition, but keyCode 229
	if (!isOption(me, el) && !isOwner(me, el)) return; // Only keys on a control, or on an option that got focus, i.e. from a screen reader

	const input = isInput(me, el);
	const close = key === "Escape" && me._open;
	const typing = Date.now() - TYPED_AT < 500; // Still adding to the typeahead text
	const click = key === "Enter" || (key === " " && !input && !typing); // Space belongs to the text in an input or while typing
	const type = !click && key.length === 1 && !getInput(me); // Typeahead when there is no input to type in

	if (click || close || type) event.preventDefault(); // Prevent submit, double popover toggle, closing parent dialog or scroll on Space
	if (close) return me.hidePopover();
	if (type) TYPED = `${typing ? TYPED : ""}${key.toLowerCase()}`;
	if (type) TYPED_AT = Date.now(); // Before opening, so the match is the active option when the popover opens

	// Let <u-listboxcontent> move focus to its last item
	if (key === "ArrowLeft" || key === "Backspace") {
		if (input && (el.selectionEnd ?? el.value.length) !== 0) return; // Not in edge of input. Without a caret to read, i.e. type="email", only when empty
		event.preventDefault(); // Prevent sideways scroll. Nothing else to prevent, as the caret is at the start
		return me.dispatchEvent(new CustomEvent(FOCUS, { composed: true }));
	}

	// Open and move focus inside
	if (me._open === false) {
		if (!click && key.length !== 1 && key !== "ArrowDown" && key !== "ArrowUp")
			return; // Only Enter, Space, a character or an arrow opens. Other keys belong to the control while closed
		me.showPopover({ source: el });
		return getInput(me)?.focus(); // Right away, so a character typed on the button lands in the input. The active option is set on toggle
	}

	getOwners(me)[0]?.focus(); // Only the owner navigates, i.e. when focus is on an option, or on the button while there is an input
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
	syncActive(me, opts[active]);
};

const onMouseDown = (me: UHTMLListboxElement, event: Event) => {
	const el = event.target as Element | null;
	const inside = isInside(me, el) && !isOwner(me, el); // Let a press in the input place the caret or keep focus on owner. Using mousedown instead of pointerdown to allow preceding click
	if (inside || isClear(me, el?.closest?.("button"))) event.preventDefault(); // Also on a clear button outside, so focus stays in the input
};

const onReset = (me: UHTMLListboxElement) => afterRender(() => render(me)); // Any reset in the root, as an option or an outside input can belong to a form by the form attribute. Let browser render before updating state

const onToggle = (me: UHTMLListboxElement, event: Partial<ToggleEvent>) => {
	if (event.target !== me) return;
	me._open = me.popover ? event.newState === "open" : undefined; // Cache open state. Not a popover when the attribute was removed while open, as the toggle event of closing arrives after
	if (me._open && event.oldState !== "open") getOwners(me)[0]?.focus(); // Move focus to owner. Not when it was open already, i.e. closed by a press on the clear button and opened again by it, as the event can arrive after focus has moved on
	syncOwners(me); // Sync expanded on controls
	syncActive(me, true); // Start over when opening, and no active option when closed
};

const onPointer = (event: Event) => {
	IS_PRESS = event.type === "pointerdown";
	if (IS_PRESS) IS_TOUCH = (event as PointerEvent).pointerType === "touch";
};

// Set up on each render, except while typing, as the list or a control can be rendered after <u-listbox> is connected, i.e. by the parser, a framework or from an API.
// Also when a control gets focus, as a control outside <u-listbox> rendered later does not cause a render
const syncOwners = (me: UHTMLListboxElement, setup = true) =>
	getOwners(me).forEach((el) => {
		if (el.nodeName === "BUTTON" || el.nodeName === "INPUT") {
			attr(el, "aria-controls", setup ? useId(getList(me)) : null);
			prop(el, "ariaExpanded", setup ? `${me._open !== false}` : null);
			prop(el, "role", setup ? "combobox" : null);
		}
		if (el.nodeName === "INPUT") {
			attr(el, "enterkeyhint", setup ? "done" : null);
			attr(el, "autocomplete", setup ? "off" : null);
		}
	});

// The clear button is hidden while there is no text to clear, and is only a tab stop while it has focus, as Tab from the input leads to it
const syncClear = (
	me: UHTMLListboxElement,
	input = getInput(me),
	setup = true,
) => {
	const clear = input?.nextElementSibling as HTMLElement | null;
	if (!input || !clear || !isClear(me, clear)) return;
	const empty = !input.value || input.readOnly || input.disabled; // Nothing to clear, or not to be changed
	const focus = !empty && clear === getFocused(me);
	attr(clear, "aria-hidden", setup ? `${!focus}` : null); // Only announced while it has focus, so screen readers do not find it while moving through the options
	attr(clear, "tabindex", setup ? (focus ? "0" : "-1") : null);
	prop(clear, "hidden", setup && empty);
};

const syncActive = (me: UHTMLListboxElement, next?: Element | true | null) => {
	const opts = [...me._options];
	const owners = getOwners(me);
	const focus = getFocused(me) as HTMLElement;
	const focusOpt = isOption(me, focus) ? focus : null;
	const focusOwn = owners.includes(focus);

	if (next === true)
		next = focusOpt || getTyped(opts) || opts.find(isSelected) || opts[0];
	const opt = (focusOpt || focusOwn) && me._open !== false ? next : null;
	for (const el of owners)
		attr(el, "aria-activedescendant", el === owners[0] ? useId(opt) : null); // Removes the attribute when no active option. Only the owner points to it
	for (const el of me.querySelectorAll('[role="option"]'))
		attr(el, ACTIVE, el === opt ? "" : null); // Not looping _options, as the previous active option can be hidden by now
	if (focusOwn) opt?.scrollIntoView?.({ block: "nearest" }); // Using ?. as JSDOM does not support scrollIntoView. NOTE: ARC complains about scrollable element not focusable if owner is not list, but we scroll to active element anyway
};

const render = (me: UHTMLListboxElement, target?: unknown) => {
	const prev = [...me._options]; // To tell if the options showing change
	me._options.clear();

	let active = false;
	let multiple = "";
	const list = getList(me);
	const typing = isInput(me, target);
	const filter = (attr(me, NOFILTER) ?? FALSE) === FALSE;
	const input = typing ? target : getInput(me);
	const query = normalize(input?.value);

	for (const item of me._items) {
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
		if (link) prop(link, "role", "option");
		else if (control) {
			multiple ||= `${control.type === "checkbox"}`;
			attr(control, "tabindex", "-1"); // tabindex makes ARC Toolkit not report interactive input
			prop(control, "inert", true);
		}
		if (option) {
			// biome-ignore format: check for hidden
			const hide = child?.hidden || control?.disabled || (filter && !!query && !normalize(item.textContent).includes(query));
			attr(option, "tabindex", "-1");
			prop(item, "hidden", !!hide); // Only on options, so the consumer can hide any other <li>
			if (!hide) {
				me._options.add(option);
				active ||= option.hasAttribute(ACTIVE);
				for (let p = item.parentElement; p && p !== list; p = p.parentElement)
					prop(p, "hidden", false); // Show everything around a visible option
			}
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
		if (me._items[0] && !list.hasAttribute("aria-label") && !attr(list, "aria-labelledby")) { // Not before the first <li>, as a framework can render the list before the label it is named by, i.e. Angular
			const button = getButton(me);
			const label = getInputLabel(button || input || me) || getText(button);
			prop(list, "ariaLabel", label); // NOTE: This intentionally goes stale if no label is available
		}
	}

	// biome-ignore format: check for change
	if (typing || (((!count && status !== me._status) || prev.length !== count || prev.some((opt) => !me._options.has(opt))) && isInput(me, getFocused(me))))
		me._live = setTimeout(onLive, 500, me, clearTimeout(me._live)); // Announce when typing pauses, and when the options showing or the text of the <output> change while focus is in the input, i.e. when the consumer renders results from an API
	me._status = status;

	syncHighlight(me, query, me._options);
	syncClear(me, input);
	if (!typing) syncOwners(me); // Not while typing, as the input then has focus, and is set up by it
	if (typing || !active) syncActive(me, true); // Start over when typing or when active is hidden
	if (!typing) me.dispatchEvent(new CustomEvent(SYNC, { composed: true })); // Sync u-listboxcontent
	me._unmutate?.takeRecords();
};

// Text to match, as it reads: any case, and spaces and line breaks as one space, as a <label> can run over several lines in the markup
const normalize = (text = "") => text.replace(/\s+/g, " ").trim().toLowerCase();
const isSelected = (opt: Element) => attr(opt, SELECTED) === "true";
const isInside = (me: Element, el: unknown) => !!el && me.contains(el as Node);
const isOwner = (me: UHTMLListboxElement, v: unknown): v is HTMLElement =>
	isInput(me, v) || getList(me) === v || isButton(me, v);

const isOption = (me: UHTMLListboxElement, v: unknown): v is HTMLElement =>
	me._options.has(v as HTMLElement);

const isInput = (me: UHTMLListboxElement, v: unknown): v is HTMLInputElement =>
	(v as Node)?.nodeName === "INPUT" &&
	(isInside(me, v)
		? !isInside(me, (v as Element).closest("li")) // Not in an option. A <li> around <u-listbox> is the consumer's
		: !!me.id && attr(v as Element, "list") === me.id);

// The clear button: a <button type="reset"> directly after the input filtering, inside or outside <u-listbox>
const isClear = (me: UHTMLListboxElement, v: unknown): boolean =>
	(v as Node)?.nodeName === "BUTTON" &&
	(v as HTMLButtonElement).type === "reset" &&
	isInput(me, (v as Element).previousElementSibling);

// The button opening the popover. A button inside the popover can only close it, so it is left to the browser
const isButton = (me: Element, v: unknown): v is HTMLButtonElement =>
	!!me.id &&
	(v as Node)?.nodeName === "BUTTON" &&
	!isInside(me, v) &&
	attr(v as Element, "popovertarget") === me.id;

const getList = (me: UHTMLListboxElement) =>
	me._items[0]?.parentElement || me.querySelector("ul,ol,menu"); // Without a <li>, the first list, so it is still hidden and pointed to while it has no options, i.e. while the consumer loads them from an API
const getButton = (me: UHTMLListboxElement): HTMLButtonElement | undefined => {
	const css = `button[popovertarget="${escCSS(me.id)}"]`;
	const btn = (me.id && me._root?.querySelectorAll(css)) || [];
	return Array.prototype.find.call(btn, (el) => !isInside(me, el));
};
const getInput = (me: UHTMLListboxElement): HTMLInputElement | null =>
	me.querySelector("input:not(:scope li input)") ||
	(me.id && me._root?.querySelector(`input[list="${escCSS(me.id)}"]`)) ||
	null;

const getListbox = (me: Node | null) => {
	for (; me; me = me.parentElement)
		if (me instanceof UHTMLListboxElement) return me;
};

const getOwners = (me: UHTMLListboxElement) =>
	[getInput(me), getButton(me), getList(me)].filter(Boolean) as HTMLElement[];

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

if (isBrowser() && !VERSIONS[VERSION]) {
	VERSIONS[VERSION] = true; // Only register once per version
	const proto = HTMLInputElement.prototype;
	const check = Object.getOwnPropertyDescriptor(proto, "checked");
	const value = Object.getOwnPropertyDescriptor(proto, "value");
	on(document, EVENTS_DOCU, onPointer, true); // Once for all listboxes, as IS_PRESS is shared. Ends on contextmenu too, as the native menu swallows pointerup on macOS
	if (check)
		Object.defineProperty(proto, "checked", {
			...check,
			set(next) {
				check.set?.call(this, next);
				const li = this.closest("li");
				if (li?.getAttribute("role") === "option" && getListbox(this))
					attr(li, SELECTED, `${this.checked}`); // Sync li[role="option"] with inside input.checked
			},
		});

	if (value)
		Object.defineProperty(proto, "value", {
			...value,
			set(next) {
				value.set?.call(this, next);
				const id = this.getAttribute("list");
				const me = getListbox((id && getRoot(this).getElementById(id)) || this);
				if (me) return me._root && isInput(me, this) && render(me); // React updates input.value directly
			},
		});
}

// Defined here, as <u-listboxcontent> looks up its <u-listbox> when it upgrades, and this file is evaluated last of the two
customElements.define("u-listbox", UHTMLListboxElement);
customElements.define("u-listboxcontent", UHTMLListboxContentElement);
