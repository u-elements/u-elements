// Active option: the FOCUS rules in u-listbox.ts, on where the active option starts, when it starts over and when there is none.
// Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import { logged, resetLog, settled } from "../../suite";
import { expect, test } from "../../test";
import {
	INLINE,
	INLINE_INPUT,
	OPTIONS,
	OUTSIDE_INPUT,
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
			const { name, cfg } = setup;

			test(`starts at the first selected option, otherwise the first option, without an input, and there is none with an input or without focus (${name})`, async ({
				page,
			}) => {
				const start = (text: string) => (cfg.input ? NONE : at(text)); // With an input, no option is active until an arrow moves to one
				await render(page, cfg);
				await expectState(page, { open: !cfg.popover, ...NONE });

				await enter(page, setup);
				await expectState(page, start("Norway"));
				await leave(page);
				await expectState(page, {
					open: !cfg.popover,
					focus: "after",
					...NONE,
				});

				await render(page, { ...cfg, checked: ["se", "pl"] });
				await expectState(page, { selected: ["Sweden", "Poland"], ...NONE });
				await enter(page, setup);
				await expectState(page, start("Sweden"));
			});
		}

		for (const setup of [POPOVER_INPUT, OUTSIDE_INPUT])
			test(`opens on the first or the last option by an arrow, also when another option is selected (${setup.name})`, async ({
				page,
			}) => {
				await render(page, { ...setup.cfg, checked: ["se"] });
				const from = page.locator(setup.cfg.button ? BUTTON : INPUT);

				await from.focus();
				await page.keyboard.press("ArrowDown");
				await expectState(page, {
					open: true,
					focus: "input",
					...at("Norway"),
				});
				await page.keyboard.press("Escape"); // Back to the input first, as an option is active
				await expectState(page, { open: true, focus: "input", ...NONE });
				await page.keyboard.press("Escape");
				await expectState(page, { open: false });
				await from.focus();
				await page.keyboard.press("ArrowUp");
				await expectState(page, {
					open: true,
					focus: "input",
					...at("Poland"),
				});
				await page.keyboard.press("Escape");
				await page.keyboard.press("Escape");
				await expectState(page, { open: false });
				if (!setup.cfg.button) return; // Enter in an input outside the popover submits instead of opening, see keyboard.ts
				await from.focus();
				await page.keyboard.press("Enter");
				await expectState(page, {
					open: true,
					focus: "input",
					...at("Sweden"),
				}); // Enter opens on the first selected option, while an arrow opens on the first or the last
			});

		test("has none when typing, and moves from the first option showing", async ({
			page,
		}) => {
			await render(page, POPOVER_INPUT.cfg);
			await enter(page, POPOVER_INPUT);
			await expectState(page, NONE);
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("Enter");
			await expectState(page, { checked: ["de"], ...at("Germany") }); // A pick keeps the active option
			await page.keyboard.press("ArrowDown");
			await expectState(page, at("Poland"));

			await page.keyboard.press("o");
			await expectState(page, { value: "o", ...NONE }); // Typing starts over
			await page.keyboard.press("ArrowDown");
			await expectState(page, { value: "o", ...at("Norway") }); // The first option showing
			await page.keyboard.press("Backspace");
			await expectState(page, { value: "", ...NONE });
			await page.keyboard.type("zz");
			await expectState(page, { value: "zz", shown: [], ...NONE }); // No options showing
			await page.keyboard.press("ArrowDown");
			await settled(page);
			await expectState(page, { value: "zz", shown: [], ...NONE }); // Nothing to move to
		});

		test("starts over with none when focus enters from outside, but not when the window gets focus again", async ({
			page,
		}) => {
			await render(page, { ...INLINE_INPUT.cfg, checked: ["se"] });
			const input = page.locator(INPUT);

			await input.focus();
			await page.keyboard.press("PageDown"); // Not End, which moves the caret in the input
			await expectState(page, at("Poland"));
			await page.keyboard.press("Tab");
			await expectState(page, { focus: "after", ...NONE });

			await option(page, "Germany").click(); // From outside
			await expectState(page, {
				focus: "input",
				checked: ["se", "de"],
				...at("Germany"),
			});
			await leave(page);
			await expectState(page, NONE);
			await input.focus();
			await expectState(page, { focus: "input", ...NONE }); // Not the selected option, as there is an input

			await page.keyboard.press("PageDown");
			await expectState(page, at("Poland"));
			await input.evaluate((el) => el.dispatchEvent(new FocusEvent("focus"))); // As when the window gets focus again
			await settled(page);
			await expectState(page, at("Poland"));
		});

		test("starts over when the popover opens", async ({ page }) => {
			await render(page, { ...POPOVER.cfg, type: "radio", checked: ["se"] });
			await enter(page, POPOVER); // By a click
			await expectState(page, at("Sweden")); // The selected option
			await page.keyboard.press("End");
			await expectState(page, at("Poland"));
			await page.keyboard.press("Escape");
			await expectState(page, { open: false, focus: "button", ...NONE });
			await page.keyboard.press("Enter");
			await expectState(page, { open: true, ...at("Sweden") }); // Starts over
			await page.keyboard.press("Escape");
			await expectState(page, { open: false });
			await page.keyboard.press("ArrowDown");
			await expectState(page, { open: true, ...at("Norway") }); // The first option, also when another is selected
			await page.keyboard.press("Escape");
			await expectState(page, { open: false });
			await page.keyboard.press("ArrowUp");
			await expectState(page, { open: true, ...at("Poland") }); // The last option
		});

		test("has none when the active option is removed, until a key moves to an option, and stays when others are added", async ({
			page,
		}) => {
			await render(page, { ...INLINE.cfg, checked: ["de"] });
			await enter(page, INLINE);
			await page.keyboard.press("ArrowUp");
			await expectState(page, at("Sweden"));

			await update(page, {
				options: [{ key: "dk", text: "Denmark" }, ...OPTIONS],
			});
			await expectState(page, {
				shown: ["Denmark", "Norway", "Sweden", "Germany", "Poland"],
				...at("Sweden"),
			});
			await update(page, {
				options: OPTIONS.filter(({ key }) => key !== "se"),
			});
			await expectState(page, {
				shown: ["Norway", "Germany", "Poland"],
				...NONE, // A mutation never sets the active option
			});
			await page.keyboard.press("ArrowDown");
			await expectState(page, at("Norway"));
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
				...at("Norway"),
			});
			await settled(page); // The toggle event comes after the popover opens, and moves focus to the input, so let it pass first
			await page.keyboard.press("ArrowDown");
			await button.focus();
			await expectState(page, {
				open: true,
				focus: "button",
				...at("Sweden"), // Only the owner points to the active option
			});
			await page.keyboard.press("ArrowDown");
			await expectState(page, { focus: "input", ...at("Germany") });

			await button.focus();
			await page.keyboard.press("o"); // Lands in the input
			await expectState(page, { focus: "input", value: "o", ...NONE });
			await button.focus();
			await page.keyboard.press("Enter"); // Does nothing but moving focus back to the input, as no option is active
			await expectState(page, {
				open: true,
				focus: "input",
				value: "o",
				checked: [],
				...NONE,
			});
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
			await expectState(page, at("Norway"));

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
			await page.keyboard.press("ArrowDown");
			await expectState(page, { focus: "input", ...at("Norway") });
			await reset.click(); // A press inside moves focus like the browser does
			await settled(page);
			const webkit = browserName === "webkit"; // WebKit does not focus a button by a press, and focus is left to the browser outside the <u-listbox>
			await expectState(page, {
				open: true,
				focus: webkit ? "body" : "reset",
				...(webkit ? at("Norway") : NONE), // Follows focus, so kept while focus is on nothing, until focus moves
			});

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
				...at("Sweden"),
			});
			await page.keyboard.press("ArrowDown");
			await expectState(page, { focus: "list", ...at("Germany") });

			await focusOption(page, "Poland");
			await page.keyboard.press("Space");
			await expectState(page, {
				focus: "list",
				checked: ["pl"],
				...at("Poland"),
			});
			await focusOption(page, "Norway");
			await page.keyboard.press("Enter");
			await expectState(page, {
				focus: "list",
				checked: ["no", "pl"],
				...at("Norway"),
			});
			expect(await logged(page, "submit")).toEqual([]);

			await focusOption(page, "Sweden");
			await leave(page); // Not by Tab, as Chromium and WebKit tab from an option to the first tab stop in the same slot
			await expectState(page, { focus: "after", ...NONE });

			await focusOption(page, "Germany"); // From outside
			await expectState(page, {
				focus: "option:Germany",
				...at("Germany"),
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
				...at("Poland"),
			});
			await page.keyboard.press("ArrowUp");
			await expectState(page, {
				open: true,
				focus: "input",
				...at("Germany"),
			});

			await focusOption(page, "Poland");
			await page.keyboard.press("Space"); // Picks, and is not typed
			await expectState(page, {
				open: true,
				focus: "input",
				checked: ["pl"],
				value: "",
				...at("Poland"),
			});
			await focusOption(page, "Norway");
			await page.keyboard.press("s"); // Lands in the input, and starts over
			await expectState(page, {
				open: true,
				focus: "input",
				value: "s",
				...NONE,
			});
			await focusOption(page, "Sweden");
			await page.keyboard.press("Escape"); // Moves focus back to the input, without closing
			await expectState(page, {
				open: true,
				focus: "input",
				value: "s",
				...NONE,
			});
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
				...at("Poland"),
			});
			await page.keyboard.press("Home");
			await expectState(page, {
				open: true,
				focus: "button",
				...at("Norway"),
			});
			await focusOption(page, "Germany");
			await page.keyboard.press("Enter");
			await expectState(page, { open: false, checked: ["de"], ...NONE });
		});
	});
};
