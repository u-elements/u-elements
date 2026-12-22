// Filter: what is typed in the input decides which options and groups are showing. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import { settled } from "../../suite";
import { expect, test } from "../../test";
import {
	INLINE_INPUT,
	OPTIONS,
	OUTSIDE_INPUT,
	POPOVER_INPUT,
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
	update,
} from "./context";

const ALL = OPTIONS.map(({ text }) => text);

export const filterTests = ({ render }: SuiteContext) => {
	test.describe("filter", () => {
		for (const setup of [INLINE_INPUT, OUTSIDE_INPUT]) {
			test(`shows the options containing the text, and the groups around them (${setup.name})`, async ({
				page,
			}) => {
				await render(page, setup.cfg);
				const input = page.locator(INPUT);
				const group = page
					.locator(`${LIST} > ul > li`)
					.filter({ has: page.locator("ul") });

				await enter(page, setup);
				await expect(group).toBeVisible();
				await page.keyboard.press("o");
				await expectState(page, {
					open: true,
					shown: ["Norway", "Poland"],
					...NONE, // Typing has no active option
				});
				await expect(group).toBeVisible(); // Around Poland
				await page.keyboard.press("r");
				await expectState(page, { shown: ["Norway"], ...NONE });
				await expect(group).toBeHidden(); // Title and all, as none of its options are showing

				await input.fill("  LAN "); // Any case, and spaces around are ignored
				await expectState(page, { shown: ["Poland"], ...NONE });
				await expect(group).toBeVisible();
				await input.fill("");
				await expectState(page, { shown: ALL, ...NONE });
			});
		}

		test("hides the list when no options contain the text", async ({
			page,
		}) => {
			await render(page, INLINE_INPUT.cfg);
			const list = page.locator(LIST);

			await enter(page, INLINE_INPUT);
			await expect(list).toBeVisible();
			await page.keyboard.type("zz");
			await expectState(page, { shown: [], ...NONE });
			await expect(list).toBeHidden();
			await page.keyboard.press("ArrowDown"); // Nothing to move to
			await page.keyboard.press("Enter");
			await settled(page);
			await expectState(page, { value: "zz", checked: [], ...NONE });

			await page.keyboard.press("Backspace");
			await page.keyboard.press("Backspace");
			await expectState(page, { shown: ALL, ...NONE });
			await expect(list).toBeVisible();
		});

		for (const setup of [POPOVER_INPUT, INLINE_INPUT, OUTSIDE_INPUT])
			test(`collapses an input while no options are showing, also while open, and keeps an input in the popover expanded (${setup.name})`, async ({
				page,
			}) => {
				await render(page, setup.cfg);
				const input = page.locator(INPUT);
				const collapsed = setup === POPOVER_INPUT ? "true" : "false";

				await enter(page, setup);
				await expect(input).toHaveAttribute("aria-expanded", "true");
				await page.keyboard.type("zz");
				await expectState(page, { open: true, shown: [], ...NONE }); // Still open, showing the <output> if any
				await expect(input).toHaveAttribute("aria-expanded", collapsed);
				if (setup.cfg.button)
					await expect(page.locator(BUTTON)).toHaveAttribute(
						"aria-expanded",
						"true",
					); // Follows the popover only
				await page.keyboard.press("Backspace");
				await expect(input).toHaveAttribute("aria-expanded", collapsed);
				await page.keyboard.press("Backspace");
				await expectState(page, { open: true, shown: ALL });
				await expect(input).toHaveAttribute("aria-expanded", "true");
			});

		test("collapses an input outside while the consumer renders no options, and expands it when it renders them", async ({
			page,
		}) => {
			await render(page, {
				...OUTSIDE_INPUT.cfg,
				nofilter: true,
				replaceOptionsOnInput: [],
			});
			const input = page.locator(INPUT);

			await enter(page, OUTSIDE_INPUT);
			await page.keyboard.press("x"); // The consumer removes every option from its input handler
			await expectState(page, { value: "x", shown: [], ...NONE });
			await expect(input).toHaveAttribute("aria-expanded", "false");
			await update(page, { options: OPTIONS }); // i.e. results from an API
			await expectState(page, { shown: ALL, ...NONE });
			await expect(input).toHaveAttribute("aria-expanded", "true");
		});

		test("leaves filtering to the consumer with data-nofilter", async ({
			page,
		}) => {
			await render(page, {
				...INLINE_INPUT.cfg,
				nofilter: true,
				replaceOptionsOnInput: [
					{ key: "fi", text: "Finland" },
					{ key: "fr", text: "France" },
				],
			});
			await enter(page, INLINE_INPUT);
			await page.keyboard.press("PageDown"); // Not End, which moves the caret in the input
			await expectState(page, at("Poland"));

			await page.keyboard.press("x"); // In none of the options, which the consumer replaces from its input handler
			await expectState(page, {
				value: "x",
				shown: ["Finland", "France"],
				...NONE, // Starts over on what the consumer rendered
			});
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("Enter");
			await expectState(page, { checked: ["fr"], ...at("France") });
		});

		test("opens and filters on text entered without a key, like paste and dictation", async ({
			page,
		}) => {
			await render(page, OUTSIDE_INPUT.cfg);
			const input = page.locator(INPUT);

			await input.focus();
			await expectState(page, { open: false, ...NONE });
			await page.keyboard.insertText("po");
			await expectState(page, {
				open: true,
				focus: "input",
				value: "po",
				shown: ["Poland"],
				...NONE,
			});
			await page.keyboard.press("Escape");
			await expectState(page, { open: false, value: "po" });
			await input.evaluate((el: HTMLInputElement) => {
				el.select();
				document.execCommand("delete"); // Removes the text without a keydown
			});
			await expectState(page, { open: true, value: "", shown: ALL });
		});

		test("does not open from an input event in the input inside the popover", async ({
			page,
		}) => {
			await render(page, POPOVER_INPUT.cfg);
			await page.locator(INPUT).evaluate((el: HTMLInputElement) => {
				el.value = "po";
				el.dispatchEvent(new InputEvent("input", { bubbles: true }));
			});
			await settled(page);
			await expectState(page, { open: false, ...NONE });
		});
	});
};
