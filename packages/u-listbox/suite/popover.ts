// Popover: opening and closing from the button, its label, the input and the consumer. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import { settled } from "../../suite";
import { expect, test } from "../../test";
import type { UHTMLListboxElement } from "../u-listbox";
import { OUTSIDE_INPUT, POPOVER_INPUT } from "../u-listbox.harness";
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
	type SuiteContext,
} from "./context";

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
	});
};
