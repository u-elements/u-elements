// Mount: parts rendered later, re-created or removed by the consumer, and several listboxes on a page. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import { settled } from "../../suite";
import { expect, test } from "../../test";
import {
	INLINE,
	INLINE_INPUT,
	OPTIONS,
	POPOVER,
	POPOVER_INPUT,
} from "../u-listbox.harness";
import {
	at,
	BUTTON,
	enter,
	expectState,
	focusOption,
	INPUT,
	LIST,
	LISTBOX,
	leave,
	NONE,
	type SuiteContext,
	update,
} from "./context";

const ALL = OPTIONS.map(({ text }) => text);

export const mountTests = ({ render }: SuiteContext) => {
	test.describe("mount", () => {
		test("works again after being unmounted while open", async ({ page }) => {
			const errors: string[] = [];
			page.on("pageerror", (error) => errors.push(error.message));
			await render(page, POPOVER_INPUT.cfg);
			await enter(page, POPOVER_INPUT);
			await page.keyboard.press("ArrowDown");
			await expectState(page, at("Norway"));

			await update(page, { mounted: false });
			await expect(page.locator(LISTBOX)).toHaveCount(0);
			await expect(page.locator("[aria-activedescendant]")).toHaveCount(0);
			await update(page, { mounted: true });
			await expectState(page, { open: false, shown: ALL, ...NONE });
			await enter(page, POPOVER_INPUT);
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("Enter");
			await expectState(page, {
				open: true,
				checked: ["se"],
				...at("Sweden"),
			});
			await settled(page);
			expect(errors).toEqual([]);
		});

		test("makes an input rendered later the owner, and the list again when it is removed", async ({
			page,
		}) => {
			await render(page, INLINE.cfg);
			const list = page.locator(LIST);
			const input = page.locator(INPUT);

			await enter(page, INLINE);
			await expectState(page, at("Norway"));
			await expect(list).toHaveAttribute("tabindex", "0");
			await leave(page);

			await update(page, { input: "inside" });
			await input.focus(); // A control outside tells nothing when it is rendered, so it is set up when it gets focus
			await expect(list).not.toHaveAttribute("tabindex"); // The input is now the tab stop
			await expectState(page, { focus: "input", ...NONE }); // The input is the owner, so none until an arrow
			await expect(input).toHaveAttribute("role", "combobox");
			await expect(input).toHaveAttribute("aria-controls", "list"); // The consumer's
			await page.keyboard.press("o");
			await page.keyboard.press("ArrowUp");
			await expectState(page, {
				shown: ["Norway", "Poland"],
				...at("Poland"),
			});

			await leave(page);
			await expectState(page, NONE);
			await update(page, { input: null, value: "" });
			await focusOption(page, "Norway"); // Followed when focus enters an option, as removing a control outside tells nothing either, and the list is not focusable until then
			await list.focus();
			await expectState(page, { shown: ALL }); // Nothing left to filter on
			await expect(list).toHaveAttribute("tabindex", "0");
			await expectState(page, { focus: "list", ...at("Norway") });
		});

		test("connects an input the consumer creates again", async ({ page }) => {
			await render(page, INLINE_INPUT.cfg);
			const input = page.locator(INPUT);

			await enter(page, INLINE_INPUT);
			await page.keyboard.press("o");
			await expectState(page, { shown: ["Norway", "Poland"] });
			const before = await input.elementHandle();

			await update(page, { inputKey: 1 }); // A new element with the same value
			expect(await input.evaluate((el, before) => el === before, before)).toBe(
				false,
			);
			await expectState(page, { value: "o", shown: ["Norway", "Poland"] });
			await input.focus();
			await expect(input).toHaveAttribute("role", "combobox");
			await page.keyboard.press("ArrowUp");
			await expectState(page, { focus: "input", ...at("Poland") });
			await page.keyboard.press("r");
			await expectState(page, { shown: ["Norway"], ...NONE });
		});

		test("sets up a button rendered later", async ({ page }) => {
			await render(page, { ...POPOVER.cfg, button: false });
			const button = page.locator(BUTTON);

			await expect(page.locator(LISTBOX)).toBeHidden();
			await update(page, { button: true });
			await button.click();
			await expectState(page, {
				open: true,
				focus: "button",
				...at("Norway"),
			});
			await expect(button).toHaveAttribute("role", "combobox");
			await expect(button).toHaveAttribute("aria-expanded", "true");
			await page.keyboard.press("Escape");
			await expectState(page, { open: false, focus: "button", ...NONE });
		});

		test("works without popover, when it is removed from state while open", async ({
			page,
		}) => {
			const errors: string[] = [];
			page.on("pageerror", (error) => errors.push(error.message));
			await render(page, POPOVER.cfg);
			await enter(page, POPOVER);

			await update(page, { popover: false, button: false });
			await expect(page.locator(LISTBOX)).toBeVisible();
			await focusOption(page, "Norway"); // The popover around changing tells nothing, so followed when focus enters an option, as the list is not focusable until then
			await page.locator(LIST).focus();
			await expect(page.locator(LIST)).toHaveAttribute("tabindex", "0"); // A tab stop again
			await page.keyboard.press("ArrowDown");
			await expectState(page, { focus: "list", ...at("Sweden") });
			expect(errors).toEqual([]);
		});

		test("keeps several listboxes apart", async ({ page }) => {
			await render(page, [
				{ ...INLINE.cfg, id: "list" },
				{ ...INLINE_INPUT.cfg, id: "other" },
			]);
			const active = (id: string) =>
				page.locator(`#${id} [data-activedescendant]`);

			await enter(page, INLINE);
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("Enter");
			await expectState(page, { checked: ["se"], ...at("Sweden") });
			await expect(active("other")).toHaveCount(0);

			await page.locator("#other-input").focus();
			await page.keyboard.press("o");
			await page.keyboard.press("ArrowDown");
			await expect(active("other")).toHaveText("Norway");
			await expectState(page, { shown: ALL, checked: ["se"], active: [] }); // Neither filtered nor active
			await expectState(
				page,
				{ shown: ["Norway", "Poland"], checked: [] },
				"other",
			);
		});
	});
};
