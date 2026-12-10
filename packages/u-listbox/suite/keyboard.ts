// Keyboard: moving, picking, which keys open a closed popover, and the keys left alone. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import { logged, resetLog, settled } from "../../suite";
import { expect, test } from "../../test";
import {
	INLINE,
	INLINE_INPUT,
	OUTSIDE_INPUT,
	POPOVER,
	POPOVER_INPUT,
	SETUPS,
} from "../u-listbox.harness";
import {
	at,
	BUTTON,
	enter,
	expectState,
	INPUT,
	LIST,
	NONE,
	type SuiteContext,
} from "./context";

export const keyboardTests = ({ render }: SuiteContext) => {
	test.describe("keyboard", () => {
		for (const setup of SETUPS) {
			const { name, owner, cfg } = setup;

			test(`moves with arrows, Home, End and Page keys, wrapping around (${name})`, async ({
				page,
			}) => {
				await render(page, cfg);
				await enter(page, setup);
				const caret = owner === "input"; // Home and End move the caret in the input, and not the active option
				const moves = [
					["ArrowDown", "Sweden"],
					["Home", caret ? "Sweden" : "Norway"],
					["End", caret ? "Sweden" : "Poland"],
					["PageUp", "Norway"],
					["ArrowDown", "Sweden"],
					["ArrowDown", "Germany"],
					["ArrowDown", "Poland"],
					["ArrowDown", "Norway"], // Wraps around
					["ArrowUp", "Poland"],
					["ArrowUp", "Germany"],
					["PageDown", "Poland"],
				];

				await expectState(page, at(owner, "Norway"));
				for (const [key, text] of moves) {
					await page.keyboard.press(key);
					if (caret && (key === "Home" || key === "End")) await settled(page); // Should not move. Not asserting the caret, as End does not move it in Firefox and WebKit on macOS
					await expectState(page, {
						open: true,
						focus: owner,
						...at(owner, text),
					});
				}
			});

			test(`picks with Enter, once per press, without submitting (${name})`, async ({
				page,
			}) => {
				await render(page, cfg);
				await resetLog(page, "change");
				await resetLog(page, "submit");
				await enter(page, setup);

				await page.keyboard.press("ArrowDown");
				await page.keyboard.press("Enter");
				await expectState(page, {
					open: true, // Checkboxes keep the popover open
					focus: owner,
					checked: ["se"],
					selected: ["Sweden"],
					...at(owner, "Sweden"),
				});
				await page.keyboard.down("Enter");
				await page.keyboard.down("Enter"); // Repeats while held down
				await page.keyboard.up("Enter");
				await expectState(page, { checked: [], selected: [] });
				await settled(page);
				expect(await logged(page, "change")).toEqual(["se", "se"]);
				expect(await logged(page, "submit")).toEqual([]);
			});
		}

		test("does not submit with Enter while no options are showing", async ({
			page,
		}) => {
			await render(page, OUTSIDE_INPUT.cfg);
			await resetLog(page, "submit");
			await enter(page, OUTSIDE_INPUT);

			await page.keyboard.type("zz");
			await expectState(page, { shown: [], ...NONE });
			await page.keyboard.press("Enter"); // Nothing to pick, and still not passed on to the form
			await settled(page);
			await expectState(page, { open: true, value: "zz", checked: [] });
			expect(await logged(page, "submit")).toEqual([]);
		});

		for (const setup of [POPOVER, INLINE]) {
			test(`picks with Space, without scrolling the page (${setup.name})`, async ({
				page,
			}) => {
				await render(page, setup.cfg);
				await enter(page, setup);
				await page.keyboard.press("Space");
				await expectState(page, {
					open: true,
					focus: setup.owner,
					checked: ["no"],
				});
				expect(await page.evaluate(() => window.scrollY)).toBe(0);
			});
		}

		test("types Space in an input", async ({ page }) => {
			await render(page, INLINE_INPUT.cfg);
			await enter(page, INLINE_INPUT);
			await page.keyboard.press("Space");
			await settled(page);
			await expectState(page, { value: " ", checked: [] });
		});

		test("leaves keys with a modifier, and keys while composing", async ({
			page,
		}) => {
			await render(page, INLINE_INPUT.cfg);
			await resetLog(page, "change");
			await enter(page, INLINE_INPUT);
			const composing = (el: Element, init: KeyboardEventInit) =>
				el.dispatchEvent(
					new KeyboardEvent("keydown", {
						bubbles: true,
						cancelable: true,
						key: "Enter",
						...init,
					}),
				);

			for (const modifier of ["Control", "Alt", "Meta"])
				await page.keyboard.press(`${modifier}+ArrowDown`);
			await page.locator(INPUT).evaluate(composing, { isComposing: true }); // Confirming a composition, as in Firefox and Safari
			await page.locator(INPUT).evaluate(composing, { keyCode: 229 }); // As in Chrome, where isComposing can be false with keyCode 229
			await settled(page);
			await expectState(page, { checked: [], ...at("input", "Norway") });
			expect(await logged(page, "change")).toEqual([]);
		});

		test("opens a closed popover from its button with Enter, Space or an arrow only", async ({
			page,
		}) => {
			await render(page, POPOVER.cfg);
			await page.locator(BUTTON).focus();

			for (const key of ["ArrowLeft", "ArrowRight", "Home", "End", "F2"]) {
				await page.keyboard.press(key);
				await settled(page);
				await expectState(page, { open: false, focus: "button", ...NONE });
			}
			for (const key of ["ArrowDown", "ArrowUp", "Enter", "Space"]) {
				await page.keyboard.press(key);
				await expectState(page, {
					open: true,
					focus: "button",
					checked: [], // Opening does not pick
					...at("button", "Norway"),
				});
				await page.keyboard.press("Escape");
				await expectState(page, { open: false, focus: "button", ...NONE });
			}
		});

		test("opens a closed popover from its input with Enter, an arrow or a change of text only", async ({
			page,
		}) => {
			await render(page, { ...OUTSIDE_INPUT.cfg, value: "o" });
			await resetLog(page, "submit");
			const input = page.locator(INPUT);
			const closed = { open: false, focus: "input", value: "o", ...NONE };
			const caretEnd = (el: HTMLInputElement) =>
				el.setSelectionRange(el.value.length, el.value.length);

			await input.focus();
			await input.evaluate(caretEnd); // So Delete has nothing to remove
			for (const key of ["ArrowLeft", "ArrowRight", "Home", "End", "Delete"]) {
				await page.keyboard.press(key);
				await settled(page);
				await expectState(page, closed);
			}
			for (const key of ["ArrowDown", "ArrowUp", "Enter"]) {
				await page.keyboard.press(key);
				await expectState(page, {
					open: true,
					focus: "input",
					value: "o",
					checked: [], // Opening does not pick
					...at("input", "Norway"),
				});
				await page.keyboard.press("Escape"); // Keeps the text
				await expectState(page, closed);
			}
			expect(await logged(page, "submit")).toEqual([]);

			await input.evaluate(caretEnd); // Not with End, which does not move the caret in Firefox and WebKit on macOS
			await page.keyboard.press("r");
			await expectState(page, {
				open: true,
				value: "or",
				shown: ["Norway"],
				...at("input", "Norway"),
			});
			await page.keyboard.press("Escape");
			await expectState(page, { open: false, value: "or", ...NONE });
			await page.keyboard.press("Backspace"); // Changes the text
			await expectState(page, {
				open: true,
				value: "o",
				shown: ["Norway", "Poland"],
				...at("input", "Norway"),
			});
		});

		test("closes with Escape, emptying the input and returning focus to the button", async ({
			page,
		}) => {
			await render(page, POPOVER_INPUT.cfg);
			await enter(page, POPOVER_INPUT);
			await page.keyboard.press("s");
			await expectState(page, { value: "s", ...at("input", "Sweden") });
			await page.keyboard.press("Escape");
			await expectState(page, {
				open: false,
				focus: "button",
				value: "",
				...NONE,
			});

			await page.locator(BUTTON).click(); // Opens unfiltered
			await expectState(page, {
				open: true,
				focus: "input",
				value: "",
				shown: ["Norway", "Sweden", "Germany", "Poland"],
				...at("input", "Norway"),
			});
			await page.keyboard.press("Escape");
			await expectState(page, { open: false, focus: "button" });
			await page.keyboard.press("ArrowDown"); // Opened by keyboard
			await expectState(page, { open: true, focus: "input" });
			await page.keyboard.press("Escape");
			await expectState(page, { open: false, focus: "button", ...NONE });
		});

		for (const setup of [POPOVER_INPUT, POPOVER, OUTSIDE_INPUT]) {
			test(`closes when Tab moves focus on (${setup.name})`, async ({
				page,
			}) => {
				await render(page, setup.cfg);
				await enter(page, setup);
				await page.keyboard.press("Tab");
				await expectState(page, { open: false, focus: "after", ...NONE });
			});
		}

		test("is one tab stop without an input", async ({ page }) => {
			await render(page, INLINE.cfg);
			await page.keyboard.press("Tab");
			await expectState(page, { focus: "list", ...at("list", "Norway") });
			await page.keyboard.press("End");
			await page.keyboard.press("Tab"); // Leaves, and does not stop on the options
			await expectState(page, { focus: "after", ...NONE });
			await page.keyboard.press("Shift+Tab");
			await expectState(page, { focus: "list", ...at("list", "Norway") }); // Starts over
			await expect(page.locator(LIST)).toBeFocused();
		});
	});
};
