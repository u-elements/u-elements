// Popover: opening and closing from the button, its label, the input and the consumer. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import { logged, resetLog, settled } from "../../suite";
import { expect, test } from "../../test";
import type { UHTMLListboxElement } from "../u-listbox";
import {
	INLINE_INPUT,
	OPTIONS,
	OUTSIDE_INPUT,
	POPOVER_INPUT,
} from "../u-listbox.harness";
import {
	AFTER,
	at,
	BUTTON,
	enter,
	expectState,
	INPUT,
	LISTBOX,
	leave,
	NONE,
	option,
	type SuiteContext,
	update,
} from "./context";

const ALL = OPTIONS.map(({ text }) => text);

export const popoverTests = ({ render }: SuiteContext) => {
	test.describe("popover", () => {
		test("opens and closes from the button and from its label", async ({
			page,
		}) => {
			await render(page, POPOVER_INPUT.cfg);
			const button = page.locator(BUTTON);
			const label = page.locator("label[for='list-button']");

			await button.focus();
			await expect(button).toHaveAttribute("aria-expanded", "false");
			await button.click();
			await expectState(page, { open: true, focus: "input" });
			await expect(button).toHaveAttribute("aria-expanded", "true");
			await expect(page.locator(LISTBOX)).toBeVisible();
			await button.click();
			await expectState(page, { open: false, focus: "button", ...NONE });
			await expect(page.locator(LISTBOX)).toBeHidden();

			await label.click();
			await expectState(page, { open: true, focus: "input" });
			await label.click(); // Closes, and does not open again
			await settled(page);
			await expectState(page, { open: false, ...NONE });
		});

		test("closes by a press outside, and when focus leaves", async ({
			page,
		}) => {
			await render(page, POPOVER_INPUT.cfg);
			await enter(page, POPOVER_INPUT);
			await page.locator(AFTER).click();
			await expectState(page, { open: false, focus: "after", ...NONE });

			await enter(page, POPOVER_INPUT);
			await leave(page);
			await expectState(page, { open: false, focus: "after", ...NONE });
		});

		test("opens and closes from a press in the input leading to it, and closes with Escape", async ({
			page,
		}) => {
			await render(page, OUTSIDE_INPUT.cfg);
			const input = page.locator(INPUT);

			await input.focus(); // Focus alone does not open
			await settled(page);
			await expectState(page, { open: false, focus: "input", ...NONE });
			await expect(input).toHaveAttribute("aria-expanded", "false");
			await input.click();
			await expectState(page, {
				open: true,
				focus: "input",
				...at("input", "Norway"),
			});
			await expect(input).toHaveAttribute("aria-expanded", "true");
			await input.click(); // A press outside the popover closes it, also on its input
			await expectState(page, { open: false, focus: "input", ...NONE });
			await input.click();
			await expectState(page, { open: true, focus: "input" });
			await page.keyboard.press("Escape");
			await expectState(page, { open: false, focus: "input", ...NONE });
			await page.locator(AFTER).click();
			await expectState(page, { open: false, focus: "after" });
		});

		test("follows a popover the consumer opens and closes", async ({
			page,
		}) => {
			await render(page, { ...POPOVER_INPUT.cfg, checked: ["pl"] });
			const listbox = page.locator(LISTBOX);

			await listbox.evaluate((el: UHTMLListboxElement) => el.showPopover());
			await expectState(page, {
				open: true,
				focus: "input", // Moved to the owner
				...at("input", "Poland"),
			});
			await listbox.evaluate((el: UHTMLListboxElement) => el.hidePopover());
			await expectState(page, { open: false, ...NONE });
		});

		test("empties the input inside when closing, with an input event and state following", async ({
			page,
		}) => {
			await render(page, { ...POPOVER_INPUT.cfg, type: "radio" });
			const close = {
				Escape: () => page.keyboard.press("Escape"),
				"a press outside": () => page.locator(AFTER).click(),
				"focus leaving": () => leave(page),
				"a radio pick": () => option(page, "Sweden").click(),
			};
			for (const [how, action] of Object.entries(close)) {
				await enter(page, POPOVER_INPUT);
				await page.keyboard.type("s");
				await expectState(page, { value: "s", shown: ["Sweden"] });
				await resetLog(page, "input");
				await action();
				await expectState(page, { open: false, value: "" });
				expect(await logged(page, "input"), how).toEqual([""]); // As if the user removed the text

				await update(page, { rewrite: 1 }); // State has followed, so the text does not come back
				await settled(page);
				await expectState(page, { open: false, value: "", shown: ALL });
			}
			await enter(page, POPOVER_INPUT);
			await expectState(page, { open: true, value: "", shown: ALL });
			await resetLog(page, "input");
			await page.keyboard.press("Escape");
			await expectState(page, { open: false });
			await settled(page);
			expect(await logged(page, "input")).toEqual([]); // Nothing to empty
		});

		test("keeps the text while a checkbox is picked", async ({ page }) => {
			await render(page, POPOVER_INPUT.cfg);
			await enter(page, POPOVER_INPUT);
			await page.keyboard.type("s");
			await option(page, "Sweden").click();
			await expectState(page, {
				open: true,
				value: "s",
				shown: ["Sweden"],
				checked: ["se"],
			});
		});

		test("never empties an input outside, or an input without popover", async ({
			page,
		}) => {
			for (const setup of [OUTSIDE_INPUT, INLINE_INPUT]) {
				await render(page, setup.cfg);
				await enter(page, setup);
				await page.keyboard.type("s");
				await leave(page);
				await settled(page);
				await expectState(page, { focus: "after", value: "s" });
			}
		});
	});
};
