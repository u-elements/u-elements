// biome-ignore format: next-line
import { afterRender, ariaNotify, attachStyle, attr, customElements, DISPLAY_BLOCK, declarativeShadowRoot, escCSS, getFocused, getRoot, getText, IS_ANDROID, IS_BROWSER, on, onMutation, prop, setValue, srText, UHTMLElement, useId } from "../utils";
import { syncHighlight } from "./highlight";
import { UHTMLListboxContentElement } from "./u-listboxcontent";
// biome-ignore format: next-line
import { ACTIVEDESCENDANT, EVENT_KEY, EVENT_SYNC, getControl, getSources, isActive, isInput, isKeyIgnore, isSource, isTouch, syncActive } from "./utils";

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

let TYPED = ""; // Typeahead text. Shared, as only one listbox has focus at a time
let TYPED_AT = 0; // When the last character was typed
const FALSE = "false";
const OPEN = ":popover-open";
const SELECTED = "aria-selected";
const SKIP = new WeakSet<UHTMLListboxElement>(); // Skip label clicks causing popover

export const UHTMLListboxStyle = DISPLAY_BLOCK;
export const UHTMLListboxShadowRoot = declarativeShadowRoot(UHTMLListboxStyle);

/**
 * The `<u-listbox>` HTML element is a listbox around a `<ul>` of options: each `<li>` around a `<label>` with a checkbox or radio is an option, selected when checked, and each `<a>` in a `<li>` is an option that is followed instead of selected.
 * An `<input aria-controls>` pointing to its id filters the options, a `<button aria-controls>` opens the popover around it, and a `<u-listboxcontent>` inside or directly before the `<button>` or `<input>` displays what is selected.
 * No MDN reference available.
 */
export class UHTMLListboxElement extends UHTMLElement {
	_announce?: ReturnType<typeof setTimeout> | number; // Pending announcement of hits
	_options = new Set<HTMLElement>();
	_output = ""; // The text of the <output> when last rendered, to tell when it changes
	_root?: Document | ShadowRoot;
	_sources?: Element[]; // What was last set up as owners, to clean up the ones that no longer are. Never used to find the owners
	_unbind?: [ReturnType<typeof onMutation>, ...(() => void)[]]; // Using underscore instead of private fields for backwards compatibility

	static get observedAttributes() {
		return ["id", "popover"]; // Using ES2015 syntax for backwards compatibility
	}
	constructor() {
		super();
		attachStyle(this, UHTMLListboxStyle);
	}
	connectedCallback() {
		this._root = getRoot(this);
		this._unbind = [
			onMutation(this, (me) => render(me, true), {
				attributeFilter:
					`${SELECTED} data-nofilter checked disabled hidden value`.split(" "),
				attributes: true,
				characterData: true,
				childList: true,
				subtree: true,
			}),
			on(this._root, "click input keydown reset", this),
			on(this._root, "focus blur toggle beforetoggle", this, true),
			on(this, "mousedown", this),
		];
	}
	attributeChangedCallback() {
		render(this);
	}
	disconnectedCallback() {
		syncActive(this);
		syncHighlight(this);
		syncOwners(this, []);
		clearTimeout(this._announce);
		this._options.clear();
		this._unbind?.map((off) => off());
		this._unbind = this._root = this._announce = this._sources = undefined;
	}
	handleEvent(e: Event) {
		if (e.type === "click") return onClick(this, e); // Also when prevented, as a link still closes
		if (e.defaultPrevented) return;
		if (e.type === "beforetoggle") onBeforeToggle(this, e as ToggleEvent);
		else if (e.type === "blur") onBlur(this, e as FocusEvent);
		else if (e.type === "focus") onFocus(this, e);
		else if (e.type === "input") onInput(this, e);
		else if (e.type === "keydown") onKeyDown(this, e as KeyboardEvent);
		else if (e.type === "mousedown") onMouseDown(this, e);
		else if (e.type === "toggle") onToggle(this, e as ToggleEvent);
		else if (e.type === "reset") afterRender(() => render(this)); // Let browser set state first
	}
}

const onClick = (me: UHTMLListboxElement, e: Event) => {
	const el = e.target as HTMLElement | null;
	const inside = me.contains(el); // Also a press on the <u-listbox> itself, i.e. its padding
	const option = inside ? el?.closest?.('[role="option"]' as "a") : null;
	if (e.defaultPrevented && !option?.href) return; // Always run if <a> even if routers prevent the click

	if (!inside) {
		const source = isSource(me, el?.closest?.("button") || el);
		if (!source) return; // Outside the <u-listbox> and its controls
		source.focus(); // Help Safari return focus to button when popover close
		if (SKIP.has(me)) return e.preventDefault();
		return attr(source, "popovertarget") || getPop(me)?.showPopover({ source });
	}

	const label = option?.firstElementChild as HTMLLabelElement | null;
	const input = label?.control as HTMLInputElement | null; // The checkbox or radio of the option, like when rendering. Not any input in it, i.e. a hidden one before
	const mouse = e.isTrusted && !isTouch(); // Real user-click, not causing virtual keyboard
	const text = mouse ? window.getSelection() : null; // Only text selected from inside, as a selection elsewhere, i.e. in the input or with user-select: none on the options, is kept by the click
	if (!text?.toString() || !me.contains(text.anchorNode)) {
		if (mouse) getSources(me).pop()?.focus(); // Not when the press ends selecting text, which is left to the browser
		if (input && input !== el) {
			e.preventDefault(); // Not left to the <label>, as Chromium does not click from it while text is selected, also the text in an input with focus
			return input.click(); // Forward option-click to input
		}
	}
	if (option?.href) return getPop(me)?.hidePopover();
	if (input) afterRender(() => render(me)); // Render after if framework patched input.checked before us
	if (input === el && input?.type === "radio") setTimeout(onRadio, 0, me, e); // Only by the click on the radio itself, as a press that ends selecting text may not pick
};

const onRadio = (me: UHTMLListboxElement, e: Event) =>
	!e.defaultPrevented && getPop(me)?.hidePopover(); // Respect e.preventDefault() on ancestor

const onMouseDown = (me: UHTMLListboxElement, e: Event) => {
	if (!isTouch()) return; // Touch only to prevent focus closing virtual keyboard, but mouse can still select text
	e.preventDefault();
	syncActive(me, (e.target as Element)?.closest?.('[role="option"]')); // Continue from the pressed option
};

const onFocus = (me: UHTMLListboxElement, e: Partial<Event>) => {
	const el = e.target as Element | null;
	const isOption = me._options.has(el as HTMLElement);
	if (isOption) syncActive(me, el); // Focus moved to an option, i.e. by a press or a screen reader
	if (isOption || isSource(me, el)) return render(me); // Sync owners and active
	const host = (me._root as ShadowRoot | undefined)?.host; // Undefined in a document
	const around = el?.contains?.(me) || (!!host && el?.contains?.(host)); // Also outside the shadow root, as contains() does not cross it
	const popover = !around && getPop(me); // Do not close if press inside focus ancestor, i.e. a <dialog>
	if (popover && !popover.contains(el as Node)) popover.hidePopover();
	syncActive(me); // No active option when focus moved away
};

// A shadow root gets no focus event when focus lands outside it, so that is read from where focus leaves to.
// Inside the root, and on nothing, the focus event or nothing handles it, like in a document
const onBlur = (me: UHTMLListboxElement, e: FocusEvent) => {
	const next = e.relatedTarget as Element | null;
	if (next && !me._root?.contains(next)) onFocus(me, { target: next });
};

const onInput = (me: UHTMLListboxElement, { target: el }: Event) => {
	const source = isSource(me, el) as HTMLInputElement | null;
	const popover = source && getPop(me);
	if (source || me.contains(el as Node)) {
		ariaNotify(); // Prepare for aria-live announcements, only for its own input events
		if (source) syncActive(me); // Typing starts over
		render(me);
	}
	if (popover && !popover.contains(source) && !popover.matches(OPEN))
		popover.showPopover({ source }); // Should open also on paste or dictation
};

const onAnnounce = (me: UHTMLListboxElement) => {
	if (!isSource(me, getFocused(me))) return; // Only announce while focus on control
	if (getPop(me)?.matches(OPEN) === false) return; // Not after closing, which empties an input inside and shows every option
	const count = me._options.size;
	const hits = `${count} ${srText(me, count === 1 ? "hit" : "hits")}`;
	ariaNotify(count ? hits : me._output || hits); // The text of the <output> while there are no options, i.e. "No results"
};

const onKeyDown = (me: UHTMLListboxElement, e: KeyboardEvent) => {
	if (isKeyIgnore(e)) return;
	const { target: el, key } = e;
	const trigger = isSource(me, el);
	if (!trigger && !me._options.has(el as HTMLElement)) return;

	const source = getSources(me).pop();
	const input = isInput(source);
	const isCaretInside = input?.selectionEnd ?? input?.value.length;
	if (!isCaretInside && !me.dispatchEvent(new KeyboardEvent(EVENT_KEY, e)))
		return e.preventDefault(); // u-listboxcontent fixes key

	const opts = [...me._options];
	const popover = getPop(me);
	const typed = Date.now() - TYPED_AT < 500 ? TYPED : ""; // Before updating TYPED
	let idx = opts.findIndex(isActive);

	const isChar = key.length === 1;
	const isClosed = popover?.matches(OPEN) === false;
	const mySpace = input ? (isClosed && !input.value) || !!opts[idx] : !typed; // Opens, picks or typeahead. With an input, picks while an option is active, opens while it is closed and empty, and is otherwise text
	const isSpace = key === " " && mySpace;
	const isText = isChar && !isSpace; // Lands in the input, or adds to the typeahead
	const isField = trigger === input && !popover?.contains(input); // An input outside the popover, or without one, is a field of its own
	const isEnter = key === "Enter" && !e.repeat; // Once per press
	const isSubmit = isEnter && isField && !opts[idx]; // Left to the browser, which submits the form of the input
	const isPick = ((isEnter && !isSubmit) || isSpace) && !e.repeat;
	const isOpening = isClosed && (isPick || isText || key.match(/^Arrow(U|D)/));
	const isOpen = !isClosed || !!isOpening; // Keys that move only act, and are only prevented, on an open popover
	const moves = {
		ArrowDown: idx < opts.length - 1 ? idx + 1 : -!!input, // With an input, no active option is a stop between the last and the first
		ArrowUp: idx > -!!input ? idx - 1 : opts.length - 1,
		PageDown: opts.length - 1,
		PageUp: 0,
		...(input ? null : { End: opts.length - 1, Home: 0 }), // Home and End move the caret in the input
		...(input && opts[idx] ? { Escape: -1 } : null), // Back to the input, without closing the popover
	};

	TYPED = !input && isText ? typed + key.toLowerCase() : ""; // Only without an input, and any other key ends the typeahead
	TYPED_AT = Date.now(); // Before opening, so the match is the active option when the popover opens
	if (isSubmit) return popover?.matches(OPEN) && popover.hidePopover(); // Before opening, as a submit replaces opening, and closed, as the consumer can prevent the submit
	if (key === "Enter" || isSpace || TYPED || (isOpen && key in moves))
		e.preventDefault(); // Prevent submit, scroll, native button click and typeahead text
	if (isOpening && trigger) popover?.showPopover({ source: trigger });

	if (!isOpening && isClosed) return; // Before moving focus, so a key that does nothing on a closed popover leaves focus where it is
	source?.focus(); // Ensure focus on source nearest list, after open popup, and before picking, so a pick from an option with focus moves focus back
	if (!isOpening && isPick && opts[idx]) return opts[idx].click();

	idx = TYPED ? getTyped(opts, idx) : (moves[key as keyof typeof moves] ?? idx); // Exclusive, as TYPED is only a single character and moves only longer keys
	if (isOpening && idx === -1 && !(input && isText))
		idx = Math.max(0, opts.findIndex(isSelected)); // Enter, Space and a typeahead without match open on the first selected option, otherwise the first

	syncActive(me, opts[idx]);
};

const onBeforeToggle = (me: UHTMLListboxElement, e: ToggleEvent) =>
	e.newState === "closed" &&
	getPop(me) === e.target &&
	setTimeout(() => SKIP.delete(me), 0, SKIP.add(me), syncActive(me)); // Skip next click if <label> or source without popovertarget

const onToggle = (me: UHTMLListboxElement, e: ToggleEvent) => {
	if (e.target !== getPop(me)) return;
	const input = isInput(getSources(me).pop());
	render(me); // Sync expanded and active
	if (e.newState === "open") return input?.focus();
	if ((e.target as Element).contains(input) && input?.value)
		setValue(input, "", "deleteContentBackward"); // Clear input in popover on close
};

const syncOwners = (me: UHTMLListboxElement, next: Element[]) => {
	const pop = getPop(me);
	for (const el of next.concat(me._sources || []))
		if (el !== me) {
			const setup = next.includes(el); // false for a previous owner to clean up
			const other = !setup && getControl(el);
			if (other && other !== me) continue; // Now controls another element, i.e. one with the same id that connected before this one disconnected

			const expanded = `${pop?.contains(el) || ((!isInput(el) || !!me._options.size) && pop?.matches(OPEN) !== false)}`; // An input in the popover is always expanded, as the listbox is next to it. Any other input controls the listbox, which is hidden without options, while the button opens the popover, which still shows the <output>
			attr(el, "aria-haspopup", setup ? "listbox" : null);
			prop(el, "ariaExpanded", setup ? expanded : null);
			prop(el, "role", setup ? "combobox" : null);
			if (!isInput(el)) continue;
			attr(el, "aria-autocomplete", setup ? "list" : null);
			const done = setup && !!pop?.contains(el); // Only inside the popover, as Enter submits from an input outside, which keeps the enterkeyhint of the consumer
			if (done || attr(el, "enterkeyhint") === "done")
				attr(el, "enterkeyhint", done ? "done" : null);
			attr(el, "autocomplete", setup ? "off" : null);
		}
	me._sources = next; // Update cache
};

const render = (me: UHTMLListboxElement, mutated = false) => {
	if (!me._root) return; // Not connected

	let changed = false;
	let group: HTMLLIElement | undefined;
	let multiple = "";
	let sync = mutated || !!me._unbind?.[0].takeRecords().length;
	const sources = getSources(me);
	const filter = (attr(me, "data-nofilter") ?? FALSE) === FALSE;
	const focus = isSource(me, getFocused(me));
	const input = isInput(sources[sources.length - 1]);
	const query = input?.value.trim().toLowerCase() || ""; // Only trimmed, as spaces inside are matched as written
	const prev = me._options; // To tell if the options showing change
	me._options = new Set();

	for (let li of me.getElementsByTagName("li")) {
		const label = li.firstElementChild as HTMLElement | null;
		const link = label?.nodeName === "A" ? (label as HTMLAnchorElement) : null;
		const toggle = (label as HTMLLabelElement)?.control as HTMLInputElement; // The checkbox or radio of an option
		const parent = !li.previousElementSibling && li.parentElement;
		const option = link || toggle;

		// Setup parent list at its first item, as items after a group return to a list that is already set up
		if (parent && parent !== me) {
			const title = group && parent.previousElementSibling;
			attr(parent, "aria-labelledby", useId(title));
			prop(parent, "role", group ? "group" : "none"); // The <u-listbox> is the listbox, so the list around the options is only structure
			prop(title, "ariaHidden", "true"); // Otherwise announced both as text in the list and as the name of the group
		}

		// biome-ignore format: Hide every item but an option with data-nofilter, which the consumer hides. Items around a showing option are shown below
		if (!option || filter) prop(li, "hidden", !option || label?.hidden || (!!query && !getText(li).toLowerCase().includes(query)));
		if (toggle) sync ||= isSelected(li) !== toggle.checked; // Checked by a click or a reset, which is no mutation
		if (toggle) multiple ||= `${toggle.type === "checkbox"}`;
		prop(li, "ariaSelected", toggle ? `${toggle.checked}` : null); // Firefox defaults to "selected" unless aria-selected="false" is set
		prop(li, "role", toggle ? "option" : "none");
		attr(li, "tabindex", toggle ? "-1" : null);
		prop(link, "ariaSelected", FALSE);
		prop(link, "role", "option");
		prop(link, "tabIndex", -1);
		prop(toggle, "inert", true);
		prop(toggle, "tabIndex", -1); // tabindex makes ARC Toolkit not report interactive input
		group = li;

		if (option && !li.hidden && me._options.add(link || li)) {
			changed ||= !prev.has(link || li);
			// @ts-expect-error Show everything around a visible option
			for (; li && li !== me; li = li.parentElement) prop(li, "hidden", false);
		}
	}

	// biome-ignore format: An optional <output for> pointing to the <u-listbox>
	const output = me.id ? me._root.querySelector(`output[for="${escCSS(me.id)}"]` as "output") : null;
	const status = output?.textContent || "";
	const count = me._options.size;
	changed ||= !count && status !== me._output;
	me._output = status;
	if (output) me._unbind?.[0].observe(output); // Its text too, so a new text is announced

	prop(output, "ariaLive", "off");
	prop(output, "hidden", !!count);
	prop(me, "ariaMultiSelectable", IS_ANDROID ? null : multiple || FALSE); // Android TalkBack does not fully support aria-multiselectable
	prop(me, "hidden", !count); // Hide empty listbox
	prop(me, "role", "listbox");
	attr(me, "tabindex", sources[1] ? null : "0"); // Not focusable if input/button

	if (sources[1] && !attr(me, "aria-label") && !attr(me, "aria-labelledby"))
		prop(me, "ariaLabel", srText(me, "options")); // Ensure label

	if (focus && (changed || prev.size !== count))
		me._announce = setTimeout(onAnnounce, 500, me, clearTimeout(me._announce)); // Announce when the options showing change, or the text of the <output> while none are, with focus on a control both now and when it pauses. So not on mount, nor for typing that changes nothing, i.e. with data-nofilter until the consumer renders results

	sync ||= sources.some((el) => !me._sources?.includes(el)); // A new control appeared
	syncHighlight(me, query, me._options);
	syncOwners(me, sources);
	if (sync) me.dispatchEvent(new CustomEvent(EVENT_SYNC, { bubbles: true })); // Only then, as every <u-listboxcontent> renders again

	if (me.hasAttribute(ACTIVEDESCENDANT)) {
		const el = me._root.getElementById(attr(me, ACTIVEDESCENDANT) || "-");
		if (!el || !isActive(el) || el.closest("[hidden]")) syncActive(me);
	} else if (focus && !input && getPop(me)?.matches(OPEN) !== false) {
		const opts = [...me._options];
		syncActive(me, opts.find(isSelected) || opts[0]); // Start at the first selected or first, like <select>
	}
	me._unbind?.[0].takeRecords();
};

const isSelected = (opt: Element) => attr(opt, SELECTED) === "true";
const getPop = (me: HTMLElement) => me.closest<HTMLElement>("[popover]");
const getTyped = (opts: HTMLElement[], active = -1) => {
	const same = TYPED === TYPED[0].repeat(TYPED.length); // Only called while TYPED has text
	const text = same ? TYPED[0] : TYPED;
	const from = Math.max(0, active + (same ? 1 : 0)); // Otherwise stay on the active option while it still matches
	const idx = [...opts.slice(from), ...opts.slice(0, from)].findIndex((opt) =>
		getText(opt).toLowerCase().startsWith(text),
	);
	return idx === -1 ? active : (idx + from) % opts.length;
};

// Only patch once, define in if-statement a transform sorting statements (i.e. Qwik) can not change order
if (IS_BROWSER && !customElements.get("u-listbox")) {
	customElements.define("u-listbox", UHTMLListboxElement);
	customElements.define("u-listboxcontent", UHTMLListboxContentElement);

	const patch = <T extends Element>(p: T, key: string, fn: (el: T) => void) => {
		const desc = Object.getOwnPropertyDescriptor(p, key);
		// biome-ignore format: next-line
		if (desc) Object.defineProperty(p, key, { ...desc, set(next) { desc.set?.call(this, next); fn(this); } });
	};

	patch(HTMLInputElement.prototype, "checked", (self) => {
		const li = self.closest("li");
		if (li?.getAttribute("role") === "option")
			for (let el = li.parentElement; el; el = el.parentElement)
				if (el instanceof UHTMLListboxElement)
					return attr(li, SELECTED, `${self.checked}`); // Queue observer
	});
	patch(HTMLInputElement.prototype, "value", (self) => {
		const el = self.isConnected && getControl(self);
		if (el instanceof UHTMLListboxElement) render(el); // Sync input.value
	});
}

// SPECIFICATION:
// <u-listbox> is the listbox itself, with role="listbox", and contains list elements with <li> elements in potentially nested lists
// The outermost list, not inside a <li>, has role="none", as it is only structure. Elements between <u-listbox> and that list, i.e. a scroll container, get no role, and only their hidden is written, see SHOWING
// NOTE: Only one outermost list is supported. More lists that are not nested is misuse, and left to the consumer
// The inner lists are role="group" with a connected title
// The name of a group is owned by <u-listbox>: the element right before its list is the title, written as aria-labelledby, replacing any the consumer has set. Only a group without a title keeps an aria-label the consumer has set, while its aria-labelledby is removed
// Showing and hiding a group is owned by <u-listbox> too: the <li> around a group is shown while any of its options is showing, and hidden otherwise, replacing any hidden the consumer has set
// The name of <u-listbox> is written once as aria-label from --sr-options, defaulting to "options", when it has a button or an input, and is left alone when the consumer has set aria-label or aria-labelledby
// It is not named by its controls, as they name themselves, and the text of a button is what is selected, i.e. by a <u-listboxcontent> inside it
// Without a control, the <u-listbox> is the tab stop, and the consumer names it
// NOTE: The name intentionally goes stale: once written, it does not follow --sr-options when it changes
// The <li> elements can contain <a> or <label><input type="radio|checkbox"> to create options
// NOTE: A <label> is not checked to have a checkbox or radio as its control. Any other control is misuse, and left to the consumer
// NOTE: required on the checkbox or radio of an option is not supported. The control is inert, so the browser can not move focus to it or show its message, and the form is then not submitted, without telling why. Validation is left to the consumer
//
// CONTROLS:
// Its controls point to it by aria-controls, matched exactly as the whole value to the id of <u-listbox>. aria-controls belongs to the consumer, and is never written or removed
// Every element with aria-controls in the root is a control, set up as a combobox. The last in document order is the owner, and filters when it is an <input>
// NOTE: aria-controls on a checkbox or radio, i.e. a "Select all", or on a button inside the popover, i.e. a button closing it, is misuse, and left to the consumer: it is set up as a control, and as the owner when it is the last
// NOTE: More than one filter input, or more than one button, pointing to the same <u-listbox> is misuse: each is set up as a combobox, but only the last filters and has focus while picking
// NOTE: aria-controls naming more ids than the <u-listbox>, or pointing to a list inside it, does not link the control
// NOTE: A control rendered, removed, or pointed elsewhere later tells nothing, so it is set up when it or the <u-listbox> gets focus, or when the <u-listbox> renders again
// A button without a popover around is a control too: it is always expanded, and has nothing to open
// An input or a button outside the popover can both point to it. A button outside opens the popover and moves focus to the input inside
// The button comes before the input, and both before <u-listbox>, as a click on an option moves focus back to the control closest to <u-listbox>, the last in the markup, whatever its type
// NOTE: A button after the input, or a control after <u-listbox>, is misuse, and left to the consumer: focus then moves to the wrong control
//
// POPOVER:
// The popover is the closest element with popover around <u-listbox>, or <u-listbox> itself. Controls outside it open it, with themselves as source, while a control inside it never opens or closes it
// A button with popovertarget is toggled by the browser, also before JavaScript has loaded, while a button without popovertarget is toggled by <u-listbox>
// popover added to or removed from an element around tells nothing, so it is followed when <u-listbox> renders again or an owner gets focus
// popover="manual" is not supported, as closing on a press outside is left to the browser, which only does so for popover and popover="auto"
// Without filter input and popover, it follows the pattern https://www.w3.org/WAI/ARIA/apg/patterns/listbox/
// With a filter input or a popover, it follows the pattern https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
//
// SHOWING:
// hidden on every <li> is owned by <u-listbox>: the <li> of an option is hidden while it is without what is typed in the filter input, and any other <li> is hidden unless it is around a showing option, i.e. a group
// With data-nofilter, hidden on the <li> of an option belongs to the consumer, and decides whether it is showing. Typing hides nothing then
// Everything around a showing option, up to <u-listbox>, is shown: hidden is also removed from the lists and from elements between <u-listbox> and its list, i.e. a scroll container, replacing any hidden the consumer has set.
// It is only removed, so without a showing option they are left as they are, inside the hidden <u-listbox>
// NOTE: A <li> with only text, i.e. "Showing 10 of 200", is always hidden, so such a text goes outside the list
// NOTE: hidden written before data-nofilter is set stays, until the consumer shows the option
// NOTE: hidden on a <label> or <a> hides its <li>, unless data-nofilter, so the option is not showing
// disabled on the <input> of an option leaves it an option, which is showing and can be active, but is never picked, as the browser does not click a disabled control.
// It gets no aria-disabled, and styling it is left to the consumer
// <u-listbox> itself is hidden while no options are showing, as an empty listbox must not be exposed, and the <output for> pointing to its id is only shown then, as the text for when there are no options
// NOTE: for on the <output> is matched exactly as the whole value to the id of <u-listbox>, like aria-controls, so an <output> with for naming more ids than the <u-listbox> is not linked
// NOTE: hidden on <u-listbox> belongs to it, so the consumer hides an element around it instead
// NOTE: A <u-listbox popover> without options is open but shows nothing, so a "No results" text in the popover needs an element with popover around both
//
// PICK:
// A click on an option picks it: a checkbox is toggled and keeps the popover open, while a radio or a link closes it. The consumer can prevent the click on a checkbox or radio to reject the pick
// A click anywhere on the option of a checkbox or radio, also on its <label>, is prevented, and clicks the checkbox or radio instead, so its click is never trusted.
// Not left to the <label>, as Chromium does not click from a <label> while text is selected, also the text in the input, which is selected again when focus moves back to it, and stays selected by touch.
// Only a press by mouse that ends selecting text in the <u-listbox> is left to the browser, which decides if it also picks. Text selected elsewhere, i.e. in the input or the page, does not count.
// The popover is closed by the click on the radio itself, so it stays open when such a press does not pick
// NOTE: A link or another control inside the <label> of an option is misuse, as its click is prevented too
// What is checked is read again after the consumer has handled the click, as a framework can write checked without the patched setter, without an event and without a mutation
//
// ANNOUNCE:
// The number of options showing is announced when the options showing change, by typing or by the consumer rendering results from an API, 500 ms after the last change
// While no options are showing, the text of the <output for> is announced instead, and again when it changes, as its text is observed too
// Only while focus is on a control, both when the change happens and when it is announced, so nothing is announced on mount, or once focus has left
// NOTE: Typing that changes nothing showing is not announced, i.e. with data-nofilter, until the consumer renders other options or changes the text of the <output>
// The live region is added by the first input event, not by focus, as an announcement is always debounced, so the screen reader has seen the live region by then
//
// FOCUS:
// The owner has focus while picking: the filter input, otherwise the button, otherwise <u-listbox> itself, which is then the tab stop
// The active option has data-activedescendant, and <u-listbox> and every control point to it by aria-activedescendant, as keys on any of them act on it.
// A screen reader only reads aria-activedescendant on the element with focus, so the others say nothing until focus lands there
// aria-expanded on the button follows the popover. On an input it also is false while no options are showing, as the listbox it controls is then hidden.
// An input in the same popover as <u-listbox> is always expanded, as the listbox is next to it
// The active option starts as the option with focus. Otherwise, with an input there is none, so the input itself is "focused" until an arrow moves to an option,
// and without an input it starts at the first selected option, otherwise the first option, like <select>. Arrow keys and clicks move it from there
// A key opening a closed popover always opens on an option, unless it is a character in the input, which lands there with no option active. Space is such a character when the input has text.
// Enter, Space and a typeahead without match open on the first selected option, otherwise the first option,
// and ArrowDown and ArrowUp on the first and the last option, also when another option is selected
// It starts over when focus enters from outside, the popover opens, or the input is typed in. When the active option is no longer showing, there is none,
// with an input until a key moves to an option, and without an input until the next change in <u-listbox> or focus on a control starts it over, i.e. when the consumer adds options
// No option is active when focus is outside the controls and options, the popover is closed, or no options are showing
// Options never need focus, but can get it from a screen reader, and are then active until a key moves focus back to the owner
// A press by mouse moves focus like the browser does, i.e. to the option, so text in the <u-listbox> can be selected. The click then moves focus back to the owner,
// unless text is selected by then, as focus on an input clears the selection. Focus then stays where it is until a key moves it back to the owner
// A press on the <u-listbox> itself, i.e. its padding, is a press inside it, so the click moves focus back to the owner too
// A press outside the <u-listbox> never moves focus back, also in the popover around it: focus is where the browser puts it, i.e. on a reset button,
// or on nothing after a press on a text, and in Safari after a press on a button. The popover is kept, and keys do nothing until focus is back on a control.
// The active option is kept while focus is on nothing, but not when an element around takes focus, i.e. a focusable <dialog>, as focus is then outside the controls and options
// A press by touch inside the <u-listbox> never moves focus, also not to the listbox while the input is the owner, so the virtual keyboard is kept.
// NOTE: A tap outside the <u-listbox>, also in the popover around it, is left to the browser like any other press, so it can move focus off the input and close the virtual keyboard
// A press never closes the popover by the focus it moves, as closing on a press outside is left to the browser
// A <u-listboxcontent> directly before the input or the button can make one of its items active instead, by pointing the control with focus to it.
// Its items are reached from either control, so with items before the button, the input inside the open popover points to them too, and the other way around.
// The control then keeps pointing to the item, and no option is active, until <u-listboxcontent> releases it, focus leaves, the input is typed in, or an option is clicked
//
// ENTER:
// Enter on the owner opens the popover or picks the active option, and then never submits a form around it
// The placement of the input tells what Enter does while no option is active, also while no options are showing, the same way it tells whether the input is emptied, see CLEAR:
// - An input inside the popover is part of the picker: Enter does nothing, so it never closes the popover. Only Escape or focus moving out does
// - An input outside the popover, or without one, is a field of its own: Enter is left to the browser, which submits its form like for any text field, and the popover closes.
//   Also on a closed popover, which Enter then does not open. The consumer can prevent the keydown or the submit to keep it
// - Held down, only the first press submits, so a pick that closes the popover is not followed by a submit from the repeats
// NOTE: The browser only submits on Enter when the form has a submit button or a single text field
// The input inside the popover gets enterkeyhint="done", as Enter picks there. An input outside keeps the enterkeyhint of the consumer, i.e. "search"
// NOTE: Ctrl or Cmd with Enter on the active link does nothing for now, as modifiers are left alone. Opening it in a new tab would need a click with the same modifiers, and window.open as fallback, as WebKit follows a modified click made by script in the same tab
//
// TYPEAHEAD:
// Without a filter input, typing moves the active option to the next option starting with what is typed, like <select>
// Characters typed within 500 ms add up, and the same character repeated steps through the options starting with it
// Space is part of the text while typing, and typing on a closed button opens with the match as the active option
// Any other key ends the typeahead, so i.e. Space right after an arrow picks
//
// CLEAR:
// When the popover closes, a filter input inside it is emptied with an input event, so it opens unfiltered and the consumer can follow
// A filter input outside the popover is never emptied, as its text is the user's. Neither is an input without popover
// NOTE: A clear button is left to the consumer. Any <button type="reset"> resets its form like normal, and <u-listbox> follows the reset
//
// KEYS:
// Arrow keys, PageUp and PageDown move the active option. Home and End do too, except in the input, where they move the caret
// ArrowDown and ArrowUp wrap around. With an input, no active option is a stop between the last and the first option, so they loop through the input too, but never the button
// Space picks like Enter, except in the input while no option is active, and while typing without an input, where it is text. Only in a closed input without text, Space opens on an option and is not typed.
// In a closed input with text, Space is typed, and opens with no option active, like any other character
// Enter, Space, arrow down, arrow up or a character opens a closed popover, except Enter in an input outside it, see ENTER. Escape or focus moving out closes it, emptying an input inside it
// With an input and an active option, Escape first leaves no option active, with focus in the input, and closes on the next press
// Other keys on a closed popover do nothing, and leave no option active. They are not prevented, so PageUp, PageDown, Home and End scroll the page or move the caret like normal
// Enter and Space held down act once per press, both when opening and when picking
// Keys with Alt, Ctrl or Cmd, and keys while composing, are left alone
// Every other key on the input or the button is first given to the <u-listboxcontent> directly before it, otherwise the one directly before the other control.
// When it handles the key, the key is prevented and left alone here, so a closed popover stays closed, also with the items before the input inside it
