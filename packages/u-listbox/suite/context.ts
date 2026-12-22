/**
 * Shared helpers for the u-listbox suite files (see ../u-listbox.suite.ts).
 * The state of a listbox is spread over several elements: the owner points to the active option, the option carries
 * data-activedescendant, and the controls carry aria-expanded. expectState reads it all in one go and retries until it matches.
 */
import type { Page } from "@playwright/test";
import { harnessHelpers } from "../../suite";
import { expect, test } from "../../test";
import type {
	HarnessConfig,
	HarnessPatch,
	Owner,
	Setup,
} from "../u-listbox.harness";

export const { render: renderHarness, update } =
	harnessHelpers<HarnessConfig>();

// Selectors of the parts of the default instance, see the markup in ../u-listbox.harness.ts
export const LISTBOX = "#list"; // Also the list, as the <u-listbox> is the listbox
export const LIST = LISTBOX;
export const POPOVER = "#list-popover"; // The <div> around, which has popover
export const INPUT = "#list-input";
export const BUTTON = "#list-button";
export const RESET = "#list-reset";
export const AFTER = "#list-after";
export const OPTION = '#list [role="option"]';
export const OWNER: Record<Owner, string> = {
	input: INPUT,
	button: BUTTON,
	list: LIST,
};

export const isAndroid = () => test.info().project.name === "Mobile Chrome"; // Emulated with an Android user agent

export type SuiteContext = {
	render: (page: Page, cfg?: HarnessPatch | HarnessPatch[]) => Promise<void>; // Render with the suite defaults applied
};

export const createContext = (defaults: HarnessPatch): SuiteContext => ({
	render: (page, cfg = {}) => renderHarness(page, cfg, defaults),
});

export type State = {
	open: boolean | "syncing"; // Always true without popover. "syncing" until aria-expanded on the controls agrees, as the component follows the popover in its toggle event. An input outside the popover is also collapsed while the listbox is hidden, while the input inside it is always expanded
	focus: string; // "input", "button", "list", "reset", "after", "option:<text>" or "body"
	active: string[]; // Text of every option with data-activedescendant
	pointers: string[]; // Text of what <u-listbox> and every control point to by aria-activedescendant, once while they all agree. Otherwise "<name>><text>" of each, with "none" for one pointing to nothing, so a mismatch shows
	checked: string[]; // Value of every checked checkbox or radio
	selected: string[]; // Text of every option with aria-selected="true"
	shown: string[]; // Text of every option that is not hidden by its <li> or anything around it
	value: string | null; // Value of the filter input
};

export const state = (page: Page, id = "list") =>
	page.evaluate((id): State => {
		const listbox = document.getElementById(id) as HTMLElement;
		const popover = listbox.closest("[popover]"); // The <div> around in the harness, or the <u-listbox> itself
		const input = document.getElementById(`${id}-input`) as HTMLInputElement;
		const text = (el?: Element | null) => el?.textContent?.trim() ?? "MISSING";
		const all = (selector: string, root: ParentNode = listbox) =>
			Array.from(root.querySelectorAll<HTMLElement>(selector));
		const name = (el: Element | null) => {
			const role = el?.getAttribute("role");
			if (!el || el === document.body) return "body";
			if (role === "option") return `option:${text(el)}`;
			if (role === "listbox") return "list";
			return el.id.replace(`${id}-`, "") || el.nodeName.toLowerCase();
		};
		const open = popover ? popover.matches(":popover-open") : true;
		const target = (el: Element) => {
			const ref = el.getAttribute("aria-activedescendant");
			return ref === null ? null : document.getElementById(ref);
		};
		const pointers = () => {
			const sources = [listbox, ...all(`[aria-controls="${id}"]`, document)];
			const strays = all("[aria-activedescendant]", document).filter(
				(el) => !sources.includes(el) && listbox.contains(target(el)), // i.e. a removed control still pointing to an option
			);
			const texts = sources.map((el) =>
				el.hasAttribute("aria-activedescendant") ? text(target(el)) : null,
			);
			if (!strays.length && texts.every((t) => t === texts[0]))
				return texts[0] === null ? [] : [texts[0]];
			return [...sources, ...strays].map(
				(el, i) =>
					`${name(el)}>${texts[i] ?? (i < sources.length ? "none" : text(target(el)))}`,
			);
		};
		const button = all(
			`button[aria-controls="${id}"][aria-expanded]`,
			document,
		);
		const inputs = all(`#${id}-input[aria-expanded]`, document);
		const hits = !listbox.hidden;
		const synced = [
			...button.map((el) => el.getAttribute("aria-expanded") === `${open}`),
			...inputs.map(
				(el) =>
					el.getAttribute("aria-expanded") ===
					`${!!popover?.contains(el) || (open && hits)}`, // Always expanded inside the popover
			),
		].every(Boolean);

		return {
			open: synced ? open : "syncing",
			focus: name(document.activeElement),
			active: all("[data-activedescendant]").map(text),
			pointers: pointers(),
			checked: all("li input:checked").map(
				(el) => (el as HTMLInputElement).value,
			),
			selected: all('[role="option"][aria-selected="true"]').map(text),
			shown: all('[role="option"]')
				.filter((el) => !el.closest("li")?.closest("[hidden]")) // From its <li> and up, where <u-listbox> writes hidden, so not from a link the consumer has hidden
				.map(text),
			value: input ? input.value : null,
		};
	}, id);

// Retries until the given parts of the state match. Follow a step that should change nothing by settled(), as this otherwise passes before a wrong change lands
export const expectState = (
	page: Page,
	expected: Partial<State>,
	id?: string,
) =>
	expect
		.poll(async () => {
			const all = await state(page, id);
			const keys = Object.keys(expected) as (keyof State)[];
			return Object.fromEntries(keys.map((key) => [key, all[key]]));
		})
		.toEqual(expected);

// The active option, with <u-listbox> and every control pointing to it
export const at = (text: string) => ({
	active: [text],
	pointers: [text],
});
export const NONE = { active: [], pointers: [] }; // No active option

export const option = (page: Page, text: string) =>
	page.locator(OPTION).filter({ hasText: new RegExp(`^\\s*${text}\\s*$`) });

// Move focus to an option, like a screen reader can
export const focusOption = (page: Page, text: string) =>
	option(page, text).evaluate((el: HTMLElement) => el.focus());

// Give the owner focus the way a user would: open the popover from its button or input, otherwise focus the input or the list
export const enter = async (page: Page, { owner, cfg }: Setup) => {
	if (cfg.button) await page.locator(BUTTON).click();
	else if (cfg.popover) await page.locator(INPUT).click();
	else await page.locator(OWNER[owner]).focus();
	await expectState(page, { open: true, focus: owner });
};

// Move focus out of the listbox and its controls
export const leave = (page: Page) => page.locator(AFTER).focus();

// Typeahead reads the time of each character. A fixed time makes characters land within the 500 ms window however slow
// the test runs, and pause() moves past it. Timers keep running
export const fixTime = async (page: Page) => {
	let now = Date.now();
	await page.clock.setFixedTime(now);
	return () => {
		now += 600;
		return page.clock.setFixedTime(now);
	};
};
