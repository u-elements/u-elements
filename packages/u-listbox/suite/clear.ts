// Clear button: a <button type="reset"> directly after the filter input empties it, with state following. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import type { Page } from "@playwright/test";
import { logged, resetLog, settled } from "../../suite";
import { expect, test } from "../../test";
import {
	INLINE_INPUT,
	OPTIONS,
	OUTSIDE_INPUT,
	POPOVER_INPUT,
} from "../u-listbox.harness";
import {
	CLEAR,
	enter,
	expectState,
	NONE,
	type SuiteContext,
	update,
} from "./context";

const ALL = OPTIONS.map(({ text }) => text);

// Hidden while there is nothing to clear, and only a tab stop and announced while it has focus
const expectClear = async (page: Page, hidden: boolean, focus = false) => {
	const clear = page.locator(CLEAR);
	await expect(clear).toHaveJSProperty("hidden", hidden);
	await expect(clear).toHaveAttribute("tabindex", focus ? "0" : "-1");
	await expect(clear).toHaveAttribute("aria-hidden", `${!focus}`);
};

export const clearTests = ({ render }: SuiteContext) => {
	test.describe("clear button", () => {
		for (const setup of [POPOVER_INPUT, INLINE_INPUT, OUTSIDE_INPUT]) {
			test(`empties the input by a press and by Enter, with state following and without a reset (${setup.name})`, async ({
				page,
			}) => {
				await render(page, { ...setup.cfg, clear: true, checked: ["se"] });
				await expectClear(page, true);
				await enter(page, setup);
				await page.keyboard.type("s");
				await expectState(page, { value: "s", shown: ["Sweden"] });
				await expectClear(page, false);
				await resetLog(page, "input");
				await resetLog(page, "reset");

				await page.locator(CLEAR).click();
				await expectState(page, {
					open: true,
					focus: "input",
					value: "",
					shown: ALL,
					checked: ["se"], // Not reset
				});
				await expectClear(page, true);
				expect(await logged(page, "input")).toEqual([""]); // An input event, as if the user removed the text

				await page.keyboard.type("s");
				await expectState(page, { value: "s", shown: ["Sweden"] });
				await page.keyboard.press("Tab"); // Leads to the clear button, as there is text to clear
				await expectState(page, { open: true, focus: "clear", ...NONE });
				await expectClear(page, false, true);
				await page.keyboard.press("Enter");
				await expectState(page, {
					open: true,
					focus: "input",
					value: "",
					shown: ALL,
					checked: ["se"],
				});
				await expectClear(page, true);
				expect(await logged(page, "input")).toEqual(["", "s", ""]);
				expect(await logged(page, "reset")).toEqual([]);

				await update(page, { rewrite: 1 }); // State has followed, so the text does not come back
				await settled(page);
				await expectState(page, { value: "", shown: ALL, checked: ["se"] });
				await expectClear(page, true);
			});
		}

		test("follows a value written from state", async ({ page }) => {
			await render(page, { ...INLINE_INPUT.cfg, clear: true, value: "s" });
			await expectState(page, { value: "s", shown: ["Sweden"] });
			await expectClear(page, false);
			await update(page, { value: "" });
			await expectState(page, { value: "", shown: ALL });
			await expectClear(page, true);
			await update(page, { value: "po" });
			await expectState(page, { value: "po", shown: ["Poland"] });
			await expectClear(page, false);
		});

		test("is set up when rendered later, and keeps what is written when the framework renders again", async ({
			page,
		}) => {
			await render(page, { ...POPOVER_INPUT.cfg, value: "s" });
			await update(page, { clear: true });
			await expectClear(page, false);
			await update(page, { rewrite: 1 });
			await settled(page);
			await expectClear(page, false);
			await update(page, { inputKey: 1 }); // A new input, with the clear button still directly after it
			await expectState(page, { value: "s" });
			await expectClear(page, false);

			await enter(page, POPOVER_INPUT);
			await page.keyboard.press("Tab");
			await expectState(page, { open: true, focus: "clear" });
			await update(page, { rewrite: 2 });
			await settled(page);
			await expectState(page, { open: true, focus: "clear" });
			await expectClear(page, false, true); // Still a tab stop while it has focus

			await update(page, { clear: false });
			await expect(page.locator(CLEAR)).toHaveCount(0);
			await update(page, { clear: true });
			await expectClear(page, false);
		});

		test("leaves a closed popover closed, and an open popover open", async ({
			page,
		}) => {
			await render(page, { ...OUTSIDE_INPUT.cfg, clear: true });
			await enter(page, OUTSIDE_INPUT);
			await page.keyboard.type("s");
			await page.keyboard.press("Escape"); // Closes, and keeps the text
			await expectState(page, { open: false, focus: "input", value: "s" });

			await page.locator(CLEAR).click();
			await expectState(page, {
				open: false,
				focus: "input",
				value: "",
				...NONE,
			});
			await settled(page);
			await expectState(page, { open: false, value: "" }); // Also after the framework has rendered the empty value

			await page.keyboard.type("s"); // Typing still opens
			await expectState(page, { open: true, value: "s", shown: ["Sweden"] });
			await page.locator(CLEAR).click(); // The press outside the popover closes it, and the clear opens it again
			await expectState(page, {
				open: true,
				focus: "input",
				value: "",
				shown: ALL,
			});
		});
	});
};
