// Active option: the FOCUS rules in u-listbox.ts, on where the active option starts, when it starts over and when there is none.
// Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import { logged, resetLog, settled } from "../../suite";
import { expect, test } from "../../test";
import {
	INLINE,
	INLINE_INPUT,
	OPTIONS,
	POPOVER,
	POPOVER_INPUT,
	SETUPS,
} from "../u-listbox.harness";
import {
	AFTER,
	at,
	BUTTON,
	enter,
	expectState,
	focusOption,
	INPUT,
	LIST,
	leave,
	NONE,
	option,
	RESET,
	type SuiteContext,
	update,
} from "./context";

export const activeTests = ({ render }: SuiteContext) => {
	test.describe("active option", () => {
		for (const setup of SETUPS) {
			const { name, owner, cfg } = setup;

			test(`starts at the first selected option, otherwise the first option, and there is none without focus (${name})`, async ({
				page,
			}) => {
				await render(page, cfg);
				await expectState(page, { open: !cfg.popover, ...NONE });

				await enter(page, setup);
				await expectState(page, at(owner, "Norway"));
				await leave(page);
				await expectState(page, {
					open: !cfg.popover,
					focus: "after",
					...NONE,
				});

				await render(page, { ...cfg, checked: ["se", "pl"] });
				await expectState(page, { selected: ["Sweden", "Poland"], ...NONE });
				await enter(page, setup);
				await expectState(page, at(owner, "Sweden"));
			});
		}

		test("starts over when typing changes which options are showing", async ({
			page,
		}) => {
			await render(page, POPOVER_INPUT.cfg);
			await enter(page, POPOVER_INPUT);
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("Enter");
			await expectState(page, { checked: ["de"], ...at("input", "Germany") }); // A pick keeps the active option
			await page.keyboard.press("ArrowDown");
			await expectState(page, at("input", "Poland"));

			await page.keyboard.press("o");
			await expectState(page, { value: "o", ...at("input", "Norway") }); // The selected option is not showing, so the first that is
			await page.keyboard.press("Backspace");
			await expectState(page, { value: "", ...at("input", "Germany") }); // The selected option is showing again
			await page.keyboard.type("zz");
			await expectState(page, { value: "zz", shown: [], ...NONE }); // No options showing
			await page.keyboard.press("Backspace");
			await page.keyboard.press("Backspace");
			await expectState(page, { value: "", ...at("input", "Germany") });
		});

		test("starts over when focus enters from outside, but not when the window gets focus again", async ({
			page,
		}) => {
			await render(page, { ...INLINE_INPUT.cfg, checked: ["se"] });
			const input = page.locator(INPUT);

			await input.focus();
			await page.keyboard.press("PageDown"); // Not End, which moves the caret in the input
			await expectState(page, at("input", "Poland"));
			await page.keyboard.press("Tab");
			await expectState(page, { focus: "after", ...NONE });

			await option(page, "Germany").click(); // From outside
			await expectState(page, {
				focus: "input",
				checked: ["se", "de"],
				...at("input", "Germany"),
			});
			await leave(page);
			await expectState(page, NONE);
			await input.focus();
			await expectState(page, at("input", "Sweden")); // The first selected option again

			await page.keyboard.press("PageDown");
			await expectState(page, at("input", "Poland"));
			await input.evaluate((el) => el.dispatchEvent(new FocusEvent("focus"))); // As when the window gets focus again
			await settled(page);
			await expectState(page, at("input", "Poland"));
		});

		test("starts over when the popover opens", async ({ page }) => {
			await render(page, { ...POPOVER.cfg, type: "radio", checked: ["se"] });
			await enter(page, POPOVER);
			await expectState(page, at("button", "Sweden"));
			await page.keyboard.press("End");
			await expectState(page, at("button", "Poland"));
			await page.keyboard.press("Escape");
			await expectState(page, { open: false, focus: "button", ...NONE });
			await page.keyboard.press("ArrowUp"); // Opens, and does not move
			await expectState(page, { open: true, ...at("button", "Sweden") });
		});

		test("starts over when the active option is removed, and stays when others are added", async ({
			page,
		}) => {
			await render(page, { ...INLINE.cfg, checked: ["de"] });
			await enter(page, INLINE);
			await page.keyboard.press("ArrowUp");
			await expectState(page, at("list", "Sweden"));

			await update(page, {
				options: [{ key: "dk", text: "Denmark" }, ...OPTIONS],
			});
			await expectState(page, {
				shown: ["Denmark", "Norway", "Sweden", "Germany", "Poland"],
				...at("list", "Sweden"),
			});
			await update(page, {
				options: OPTIONS.filter(({ key }) => key !== "se"),
			});
			await expectState(page, {
				shown: ["Norway", "Germany", "Poland"],
				...at("list", "Germany"), // The selected option
			});
		});

		test("keeps the active option when focus moves to the button, where keys move focus back to the input", async ({
			page,
		}) => {
			await render(page, POPOVER_INPUT.cfg);
			const button = page.locator(BUTTON);

			await button.focus();
			await expectState(page, { open: false, ...NONE });
			await page.keyboard.press("ArrowDown");
			await expectState(page, {
				open: true,
				focus: "input",
				...at("input", "Norway"),
			});
			await page.keyboard.press("ArrowDown");
			await button.focus();
			await expectState(page, {
				open: true,
				focus: "button",
				...at("input", "Sweden"), // Only the owner points to the active option
			});
			await page.keyboard.press("ArrowDown");
			await expectState(page, { focus: "input", ...at("input", "Germany") });

			await button.focus();
			await page.keyboard.press("o"); // Lands in the input
			await expectState(page, {
				focus: "input",
				value: "o",
				...at("input", "Norway"),
			});
			await button.focus();
			await page.keyboard.press("Enter");
			await expectState(page, { open: true, focus: "input", checked: ["no"] });
			await button.focus();
			await page.keyboard.press("Escape");
			await expectState(page, { open: false, focus: "button", ...NONE });
		});

		test("has none while focus is on another control inside, like a reset button", async ({
			page,
			browserName,
		}) => {
			await render(page, { ...POPOVER_INPUT.cfg, reset: true });
			await resetLog(page, "change");
			const reset = page.locator(RESET);

			await enter(page, POPOVER_INPUT);
			await page.keyboard.press("ArrowDown");
			await expectState(page, at("input", "Sweden"));

			await reset.focus(); // Enter would now press the button, so no option shows as active
			await expectState(page, { open: true, focus: "reset", ...NONE });
			await update(page, {
				options: [...OPTIONS, { key: "fi", text: "Finland" }],
			});
			await expect(option(page, "Finland")).toBeVisible();
			await expectState(page, { open: true, focus: "reset", ...NONE });
			await page.keyboard.press("Enter");
			await settled(page);
			await expectState(page, { open: true, focus: "reset", ...NONE });
			expect(await logged(page, "change")).toEqual([]); // Nothing picked

			await page.locator(INPUT).focus();
			await expectState(page, { focus: "input", ...at("input", "Norway") }); // Starts over
			await reset.click(); // A press inside moves focus like the browser does
			await settled(page);
			await expectState(
				page,
				browserName === "webkit"
					? { open: true, focus: "input", ...at("input", "Norway") } // WebKit does not focus a button by a press, so the click moves focus back to the input
					: { open: true, focus: "reset", ...NONE },
			);

			await reset.focus();
			await page.locator(AFTER).focus();
			await expectState(page, { open: false, focus: "after", ...NONE });
		});

		test("follows focus moved to an option, until a key moves focus back to the list", async ({
			page,
		}) => {
			await render(page, INLINE.cfg);
			await resetLog(page, "submit");
			await page.locator(LIST).focus();

			await focusOption(page, "Sweden"); // Like a screen reader can
			await expectState(page, {
				focus: "option:Sweden",
				...at("list", "Sweden"),
			});
			await page.keyboard.press("ArrowDown");
			await expectState(page, { focus: "list", ...at("list", "Germany") });

			await focusOption(page, "Poland");
			await page.keyboard.press("Space");
			await expectState(page, {
				focus: "list",
				checked: ["pl"],
				...at("list", "Poland"),
			});
			await focusOption(page, "Norway");
			await page.keyboard.press("Enter");
			await expectState(page, {
				focus: "list",
				checked: ["no", "pl"],
				...at("list", "Norway"),
			});
			expect(await logged(page, "submit")).toEqual([]);

			await focusOption(page, "Sweden");
			await leave(page); // Not by Tab, as Chromium and WebKit tab from an option to the first tab stop in the same slot
			await expectState(page, { focus: "after", ...NONE });

			await focusOption(page, "Germany"); // From outside
			await expectState(page, {
				focus: "option:Germany",
				...at("list", "Germany"),
			});
		});

		test("follows focus moved to an option, until a key moves focus back to the input", async ({
			page,
		}) => {
			await render(page, POPOVER_INPUT.cfg);
			await enter(page, POPOVER_INPUT);

			await focusOption(page, "Poland");
			await expectState(page, {
				open: true,
				focus: "option:Poland",
				...at("input", "Poland"),
			});
			await page.keyboard.press("ArrowUp");
			await expectState(page, {
				open: true,
				focus: "input",
				...at("input", "Germany"),
			});

			await focusOption(page, "Poland");
			await page.keyboard.press("Space"); // Picks, and is not typed
			await expectState(page, {
				open: true,
				focus: "input",
				checked: ["pl"],
				value: "",
				...at("input", "Poland"),
			});
			await focusOption(page, "Norway");
			await page.keyboard.press("s"); // Lands in the input
			await expectState(page, {
				open: true,
				focus: "input",
				value: "s",
				...at("input", "Sweden"),
			});
			await focusOption(page, "Sweden");
			await page.keyboard.press("Escape");
			await expectState(page, { open: false, ...NONE });
		});

		test("follows focus moved to an option, until a key moves focus back to the button", async ({
			page,
		}) => {
			await render(page, { ...POPOVER.cfg, type: "radio", checked: ["se"] });
			await enter(page, POPOVER);

			await focusOption(page, "Poland");
			await expectState(page, {
				open: true,
				focus: "option:Poland",
				...at("button", "Poland"),
			});
			await page.keyboard.press("Home");
			await expectState(page, {
				open: true,
				focus: "button",
				...at("button", "Norway"),
			});
			await focusOption(page, "Germany");
			await page.keyboard.press("Enter");
			await expectState(page, { open: false, checked: ["de"], ...NONE });
		});
	});
};
