// biome-ignore format: next-line
import { afterRender, ariaNotify, attachStyle, attr, customElements, DISPLAY_BLOCK, declarativeShadowRoot, escCSS, getFocused, getRoot, getText, IS_ANDROID, IS_BROWSER, on, onMutation, prop, setValue, srText, UHTMLElement, useId } from "../utils";
import { syncHighlight } from "./highlight";
import { UHTMLListboxContentElement } from "./u-listboxcontent";
// biome-ignore format: next-line
import { ACTIVEDESCENDANT, CONTROLS, EVENT_KEY, EVENT_SYNC, getControl, isActive, isInput, isKeyIgnore, isSource, isTouch, syncActive } from "./utils";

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
	_sources?: HTMLElement[]; // The controls as last set up by render, which the handlers act on, as a control changed later is only followed from the next render. The last is the owner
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
		syncSources(this, []);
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
		const pop = getPop(me);
		if (!pop || attr(source, "popovertarget")) return; // Toggled by the browser
		if (pop.matches(OPEN) && !isInput(source) && !pop.contains(source))
			return pop.hidePopover(); // A click without a press, i.e. from a screen reader, as a press already closed it by light dismiss
		return pop.showPopover({ source });
	}

	const label = option?.firstElementChild as HTMLLabelElement | null;
	const input = label?.control as HTMLInputElement | null; // The checkbox or radio of the option, like when rendering. Not any input in it, i.e. a hidden one before
	const mouse = e.isTrusted && !isTouch(); // Real user-click, not causing virtual keyboard
	const text = mouse ? window.getSelection() : null; // Only text selected from inside, as a selection elsewhere, i.e. in the input or with user-select: none on the options, is kept by the click
	if (!text?.toString() || !me.contains(text.anchorNode)) {
		if (mouse) (me._sources?.[0] || me).focus(); // Not when the press ends selecting text, which is left to the browser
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

const onBlur = (me: UHTMLListboxElement, e: FocusEvent) => {
	const next = e.relatedTarget as Element | null;
	if (next && !me._root?.contains(next)) onFocus(me, { target: next }); // A shadow root gets no focus event when focus lands outside it
};

const onInput = (me: UHTMLListboxElement, { target: el }: Event) => {
	const source = isSource(me, el) as HTMLInputElement | null;
	const popover = source && getPop(me);
	if (source || me.contains(el as Node)) {
		if (source) syncActive(me); // Typing starts over
		ariaNotify(); // Prepare for aria-live announcements, only for its own input events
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

	const source = me._sources?.[0] || me; // The owner, which is <u-listbox> itself without controls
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
	const isField = !!input && trigger === input && !popover?.contains(input); // An input outside the popover, or without one, is a field of its own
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
	render(me); // Sync expanded and active
	const input = isInput(me._sources?.[0]);
	if (e.newState === "open") return input?.focus();
	if ((e.target as Element).contains(input) && input?.value)
		setValue(input, "", "deleteContentBackward"); // Clear input in popover on close
};

const syncSources = (me: UHTMLListboxElement, next: HTMLElement[]) => {
	const prev = me._sources || [];
	me._sources = next; // Before getPop, which reads it
	const pop = getPop(me);
	for (const el of next.concat(prev)) {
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
};

const render = (me: UHTMLListboxElement, mutated = false) => {
	if (!me._root) return; // Not connected

	let changed = false;
	let group: HTMLLIElement | undefined;
	let multiple = "";
	let sync = mutated || !!me._unbind?.[0].takeRecords().length;
	const css = `[${CONTROLS}="${escCSS(me.id)}"]:is(button,input)` as "input";
	const sources = me.id ? [...me._root.querySelectorAll(css)].reverse() : [];
	const filter = (attr(me, "data-nofilter") ?? FALSE) === FALSE;
	const focus = isSource(me, getFocused(me));
	const input = isInput(sources[0]);
	const query = input?.value.trim().toLowerCase() || ""; // Only trimmed, as spaces inside are matched as written
	const prev = me._options; // To tell if the options showing change
	me._options = new Set();

	for (let li of me.getElementsByTagName("li")) {
		const child = li.firstElementChild as HTMLElement | null;
		const link = child?.nodeName === "A" ? (child as HTMLAnchorElement) : null;
		const toggle = (child as HTMLLabelElement)?.control as HTMLInputElement; // The checkbox or radio of an option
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
		if (!option || filter) prop(li, "hidden", !option || child?.hidden || toggle?.disabled || (!!query && !getText(child).toLowerCase().includes(query)));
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
			changed ||= !prev.has(link || li); // Before the loop below, which moves li up to <u-listbox>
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
	attr(me, "tabindex", sources[0] ? null : "0"); // Not focusable if input/button

	if (!attr(me, "aria-label") && !attr(me, "aria-labelledby"))
		prop(me, "ariaLabel", srText(me, "options")); // Ensure label

	if (focus && (changed || prev.size !== count))
		me._announce = setTimeout(onAnnounce, 500, me, clearTimeout(me._announce)); // Announce when the options showing change, or the text of the <output> while none are, with focus on a control both now and when it pauses. So not on mount, nor for typing that changes nothing, i.e. with data-nofilter until the consumer renders results

	sync ||= sources.some((el) => !me._sources?.includes(el)); // A new source appeared
	syncHighlight(me, query, me._options);
	syncSources(me, sources);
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
const getPop = (me: UHTMLListboxElement) => {
	const pop = me.closest<HTMLElement>("[popover]");
	return pop && me._sources?.some((el) => !pop.contains(el)) ? pop : null; // A removed button still counts until the next render, so its open popover closes when focus leaves
};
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

// SPECIFICATION
// The tests are the specification of behavior: u-listbox.suite.ts (every framework) and u-listbox.spec.ts (DOM only).
// What follows is what the tests do not say: the vocabulary, why it behaves as it does, and what is misuse or not supported.
//
// VOCABULARY:
// <u-listbox> is the listbox. Each <li> directly around a <label> with a checkbox or radio is an option, and so is each <a> directly in a <li>.
// A list nested in a <li> is a group, titled by the element right before it. The outermost list is only structure.
// A control is an element in the root with aria-controls exactly the id of <u-listbox>. The last control in document order is the owner, which has focus while picking, and filters when it is an <input>.
// Without controls, <u-listbox> is its own owner and tab stop. The popover is the closest element with popover around <u-listbox>, or <u-listbox> itself, when a control outside it opens it. Otherwise it belongs to the consumer, and is never opened or closed by <u-listbox>.
// It follows https://www.w3.org/WAI/ARIA/apg/patterns/listbox/, and with a filter input or a popover https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
//
// WHY:
// - Selection is only the checked state of the checkbox or radio, so forms, reset and markup without JavaScript work as native, and the class adds no API
// - <u-listbox> is always named, as a listbox needs a name: by --sr-options unless the consumer names it, and not by its controls, as they name themselves, and the text of a button is what is selected
// - Every control points to the active option by aria-activedescendant, as keys on any of them act on it, while a screen reader only reads it on the element with focus
// - The button comes before the input, and both before <u-listbox>, as a click on an option moves focus back to the control closest to <u-listbox>
// - A control, or popover on an element around, that is rendered, removed or changed later tells nothing, so it is followed when a control or <u-listbox> gets focus, or <u-listbox> renders again
// - A button with popovertarget is toggled by the browser, so it works before JavaScript has loaded. One without is toggled by <u-listbox>
// - Closing on a press outside is left to the browser, so a press never closes the popover by the focus it moves
// - hidden on every <li> belongs to <u-listbox>, unless data-nofilter. Everything around a showing option is shown, replacing a hidden from the consumer. It is only removed, so without a showing option they are left as they are, inside the hidden <u-listbox>
// - hidden on a <label> or <a>, or disabled on the checkbox or radio, hides the option, unless data-nofilter: a disabled option can not be picked, and a checked one is neither submitted nor shown by <u-listboxcontent>
// - <u-listbox> is hidden without showing options, as an empty listbox must not be exposed. The <output for> is shown and announced instead
// - A click anywhere on an option is prevented, and clicks its checkbox or radio instead, so that click is never trusted. Not left to the <label>, as Chromium does not click
//   from a <label> while text is selected, also the text in the input, which is selected again when focus moves back to it, and stays selected by touch
// - A press by mouse that ends selecting text inside <u-listbox> is left to the browser, as focus on the input would clear the selection. So a radio closes the popover on its own click, not on the press
// - What is checked is read again after the consumer has handled the click, as a framework can write checked past the patched setter, without an event or a mutation
// - A press by touch inside <u-listbox> never moves focus, so the virtual keyboard is kept
// - The live region is added by the first input event, not by focus, as announcements are debounced, so the screen reader has seen it by then
// - The placement of the input tells what it is. Inside the popover it is part of the picker: Enter never closes or submits from it, and it is emptied when the popover closes, so it opens unfiltered.
//   Outside the popover, or without one, it is a field of its own: Enter with no active option is left to the browser, which submits its form, and its text is the user's, so it is never emptied
// - The input inside the popover gets enterkeyhint="done", as Enter picks there. An input outside keeps the enterkeyhint of the consumer, i.e. "search"
// - Home and End move the caret in the input. With an input, no active option is a stop between the last and the first option, so arrows loop through the input, but never the button
// - Every other key on a control is first given to each <u-listboxcontent> of the <u-listbox>, in the order they were connected, i.e. document order, until one handles it.
//   A handled key is prevented and left alone here, so a closed popover stays closed. A key is only given from an input with the caret at the start
//
// NOTES:
// NOTE: Only one outermost list is supported. More lists that are not nested is misuse, and left to the consumer
// NOTE: A group without a title keeps the aria-label of the consumer, while its aria-labelledby is removed
// NOTE: The name of <u-listbox> intentionally goes stale: once written, it does not follow --sr-options when it changes
// NOTE: A <label> is not checked to have a checkbox or radio as its control. Any other control is misuse, and is made inert
// NOTE: A link or another control inside the <label> of an option is misuse, as its click is prevented too
// NOTE: required on the checkbox or radio of an option is not supported. The control is inert, so the browser can not move focus to it or show its message, and the form is then not submitted without telling why
// NOTE: aria-controls on a checkbox or radio, i.e. a "Select all", or on a button inside the popover, i.e. a button closing it, is misuse: it is set up as a control, and as the owner when it is the last
// NOTE: More than one filter input, or more than one button, pointing to the same <u-listbox> is misuse: each is set up as a combobox, but only the last filters and has focus while picking
// NOTE: A button after the input, or a control after <u-listbox>, is misuse: focus then moves to the wrong control
// NOTE: aria-controls naming more ids than the <u-listbox>, or pointing to a list inside it, does not link the control. Neither does for on an <output> naming more ids
// NOTE: popover="manual" is not supported, as the browser only closes popover and popover="auto" on a press outside
// NOTE: hidden on <u-listbox> belongs to it, so the consumer hides an element around it instead
// NOTE: A <u-listbox popover> without options is open but shows nothing, so a "No results" text in the popover needs an element with popover around both
// NOTE: A tap outside <u-listbox>, also in the popover around it, is left to the browser, and can move focus off the input and close the virtual keyboard
// NOTE: The browser only submits on Enter when the form has a submit button or a single text field
// NOTE: Ctrl or Cmd with Enter on the active link does nothing for now, as modifiers are left alone. Opening it in a new tab would need a click with the same modifiers, and window.open as fallback, as WebKit follows a modified click made by script in the same tab
// NOTE: A clear button is left to the consumer. A <button type="reset"> resets its form like normal, and <u-listbox> follows the reset
