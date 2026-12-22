// Form: the checkboxes and radios are native, so they are submitted and reset by their form. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import { expect, test } from "../../test";
import { INLINE_INPUT, OPTIONS, POPOVER } from "../u-listbox.harness";
import {
	enter,
	expectState,
	option,
	RESET,
	type SuiteContext,
} from "./context";

const ALL = OPTIONS.map(({ text }) => text);

export const formTests = ({ render }: SuiteContext) => {
	test.describe("form", () => {
		test("submits the checked options with the form, also from a closed popover", async ({
			page,
		}) => {
			await render(page, POPOVER.cfg);
			const values = () =>
				page.evaluate(() => {
					const form = document.getElementById("list-form") as HTMLFormElement;
					return new FormData(form).getAll("list");
				});

			expect(await values()).toEqual([]);
			await enter(page, POPOVER);
			await option(page, "Norway").click();
			await option(page, "Poland").click();
			await page.keyboard.press("Escape");
			await expectState(page, { open: false, checked: ["no", "pl"] });
			expect(await values()).toEqual(["no", "pl"]);
		});

		test("follows a reset of the form", async ({ page }) => {
			await render(page, { ...INLINE_INPUT.cfg, reset: true });
			await enter(page, INLINE_INPUT);
			await page.keyboard.press("s");
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("Enter");
			await expectState(page, {
				value: "s",
				shown: ["Sweden"],
				checked: ["se"],
				selected: ["Sweden"],
			});

			await page.locator(RESET).click();
			await expectState(page, {
				value: "",
				shown: ALL,
				checked: [],
				selected: [],
			});
		});
	});
};
