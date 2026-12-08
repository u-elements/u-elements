// Typeahead: the TYPEAHEAD rules in u-listbox.ts, for a listbox without a filter input. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import { logged, resetLog, settled } from "../../suite";
import { expect, test } from "../../test";
import { INLINE, PLACES, POPOVER, POPOVER_INPUT } from "../u-listbox.harness";
import {
	at,
	BUTTON,
	enter,
	expectState,
	fixTime,
	focusOption,
	NONE,
	type SuiteContext,
} from "./context";

export const typeaheadTests = ({ render }: SuiteContext) => {
	test.describe("typeahead", () => {
		test("moves to the next option starting with what is typed", async ({
			page,
		}) => {
			await render(page, { ...INLINE.cfg, options: PLACES });
			const pause = await fixTime(page);
			await enter(page, INLINE);
			await expectState(page, at("list", "Norway"));

			await page.keyboard.press("s");
			await expectState(page, { focus: "list", ...at("list", "Sweden") });
			await page.keyboard.press("s"); // The same character again steps to the next
			await expectState(page, at("list", "Switzerland"));
			await page.keyboard.type("ss");
			await expectState(page, at("list", "Sweden")); // Past Spain, and around

			await pause();
			await page.keyboard.type("sp"); // Characters add up
			await expectState(page, at("list", "Spain"));
			await pause();
			await page.keyboard.type("sw");
			await expectState(page, at("list", "Sweden"));
			await pause();
			await page.keyboard.type("swi");
			await expectState(page, at("list", "Switzerland"));

			await pause();
			await page.keyboard.press("x"); // No match
			await settled(page);
			await expectState(page, { focus: "list", ...at("list", "Switzerland") });
		});

		test("takes Space as text while typing, and as a pick after a pause", async ({
			page,
		}) => {
			await render(page, { ...INLINE.cfg, options: PLACES });
			await resetLog(page, "submit");
			const pause = await fixTime(page);
			await enter(page, INLINE);

			await page.keyboard.type("new z");
			await expectState(page, { checked: [], ...at("list", "New Zealand") });
			await pause();
			await page.keyboard.press("Space");
			await expectState(page, {
				checked: ["New Zealand"],
				...at("list", "New Zealand"),
			});
			expect(await page.evaluate(() => window.scrollY)).toBe(0);
			expect(await logged(page, "submit")).toEqual([]);
		});

		test("matches any case, from an option with focus too, and leaves keys with a modifier", async ({
			page,
		}) => {
			await render(page, { ...INLINE.cfg, options: PLACES });
			const pause = await fixTime(page);
			await enter(page, INLINE);

			await page.keyboard.press("Shift+G");
			await expectState(page, at("list", "Germany"));
			await pause();
			await page.keyboard.press("ArrowDown"); // Arrows continue from the match
			await expectState(page, at("list", "New York"));
			await page.keyboard.press("n"); // Steps to the next starting with n
			await expectState(page, at("list", "New Zealand"));

			await pause();
			await focusOption(page, "Norway");
			await page.keyboard.press("g");
			await expectState(page, { focus: "list", ...at("list", "Germany") });

			await pause();
			await page.keyboard.press("Control+s");
			await page.keyboard.press("Alt+s");
			await settled(page);
			await expectState(page, at("list", "Germany"));
		});

		test("opens a closed popover on the match, from its button", async ({
			page,
		}) => {
			await render(page, {
				...POPOVER.cfg,
				type: "radio",
				options: PLACES,
				checked: ["Germany"],
			});
			const pause = await fixTime(page);
			const open = { open: true, focus: "button" };
			await page.locator(BUTTON).focus();

			await page.keyboard.press("s");
			await expectState(page, {
				...open,
				checked: ["Germany"],
				...at("button", "Sweden"), // Not the selected option
			});
			await page.keyboard.press("p"); // Adds up with what opened it
			await expectState(page, { ...open, ...at("button", "Spain") });

			await pause();
			await page.keyboard.type("new y"); // Space is text, so it neither picks nor closes
			await expectState(page, {
				...open,
				checked: ["Germany"],
				...at("button", "New York"),
			});
			await pause();
			await page.keyboard.press("Enter");
			await expectState(page, {
				open: false,
				focus: "button",
				checked: ["New York"],
				...NONE,
			});

			await pause();
			await page.keyboard.type("zz"); // No match, so it opens on the selected option
			await expectState(page, { ...open, ...at("button", "New York") });
			await pause();
			await page.keyboard.type("sw");
			await page.keyboard.press("Space"); // Still text
			await settled(page);
			await expectState(page, {
				...open,
				checked: ["New York"],
				...at("button", "Sweden"),
			});
			await pause();
			await page.keyboard.press("Space"); // Picks, and a radio closes
			await expectState(page, { open: false, checked: ["Sweden"], ...NONE });
		});

		test("types in the input when there is one", async ({ page }) => {
			await render(page, { ...POPOVER_INPUT.cfg, options: PLACES });
			await fixTime(page);
			await page.locator(BUTTON).focus();

			await page.keyboard.press("s"); // Opens, and lands in the input
			await expectState(page, {
				open: true,
				focus: "input",
				value: "s",
				...at("input", "Sweden"),
			});
			await page.keyboard.press("p");
			await expectState(page, {
				value: "sp",
				shown: ["Spain"],
				...at("input", "Spain"),
			});
		});
	});
};
