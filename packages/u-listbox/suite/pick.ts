// Pick: checkboxes, radios and links picked by click and keyboard, and what the consumer is told. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import { logged, resetLog, settled } from "../../suite";
import { expect, test } from "../../test";
import {
	INLINE,
	INLINE_INPUT,
	OUTSIDE_INPUT,
	POPOVER_INPUT,
	SETUPS,
} from "../u-listbox.harness";
import {
	at,
	enter,
	expectState,
	focusOption,
	LIST,
	NONE,
	option,
	type SuiteContext,
} from "./context";

export const pickTests = ({ render }: SuiteContext) => {
	test.describe("pick", () => {
		for (const setup of SETUPS) {
			const { name, owner, cfg } = setup;

			test(`toggles checkboxes by click, with a change event for each, and continues from the clicked option (${name})`, async ({
				page,
			}) => {
				await render(page, cfg);
				await resetLog(page, "change");
				await enter(page, setup);

				await option(page, "Sweden").click();
				await option(page, "Poland").click();
				await expectState(page, {
					open: true, // Stays open for more picks
					focus: owner, // A press on an option does not take focus
					checked: ["se", "pl"],
					selected: ["Sweden", "Poland"],
					...at("Poland"),
				});
				await option(page, "Sweden").click();
				await expectState(page, {
					open: true,
					checked: ["pl"],
					selected: ["Poland"],
					...at("Sweden"),
				});
				await page.keyboard.press("ArrowDown");
				await expectState(page, { focus: owner, ...at("Germany") });
				await settled(page);
				expect(await logged(page, "change")).toEqual(["se", "pl", "se"]);
			});
		}

		test("picks a radio and closes, with focus back on the button", async ({
			page,
		}) => {
			const setup = POPOVER_INPUT;
			const { cfg } = setup;
			await render(page, { ...cfg, type: "radio", checked: ["se"] });
			await resetLog(page, "change");
			await enter(page, setup);
			await expectState(page, NONE); // Not the selected option, as there is an input

			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("ArrowDown");
			await expectState(page, at("Germany"));
			await page.keyboard.press("Enter");
			await expectState(page, {
				open: false,
				focus: "button",
				checked: ["de"],
				selected: ["Germany"], // The radio it replaced is no longer selected
				...NONE,
			});

			await enter(page, setup);
			await expectState(page, NONE);
			await option(page, "Poland").click();
			await expectState(page, {
				open: false,
				focus: "button",
				checked: ["pl"],
				selected: ["Poland"],
				...NONE,
			});
			await settled(page);
			expect(await logged(page, "change")).toEqual(["de", "pl"]);
		});

		test("picks a radio and closes, with focus still in the input leading to the popover", async ({
			page,
		}) => {
			await render(page, { ...OUTSIDE_INPUT.cfg, type: "radio" });
			await enter(page, OUTSIDE_INPUT);
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("Enter");
			await expectState(page, {
				open: false,
				focus: "input",
				checked: ["se"],
				...NONE,
			});
		});

		test("picks one radio at a time without a popover", async ({ page }) => {
			await render(page, { ...INLINE.cfg, type: "radio" });
			await enter(page, INLINE);
			await page.keyboard.press("Enter");
			await expectState(page, { checked: ["no"], selected: ["Norway"] });
			await page.keyboard.press("End");
			await page.keyboard.press("Space");
			await expectState(page, {
				focus: "list",
				checked: ["pl"],
				selected: ["Poland"],
				...at("Poland"),
			});
		});

		test("picks by a press anywhere on the option, also outside its label", async ({
			page,
		}) => {
			await page.addStyleTag({
				content: "u-listbox li { display: block; padding: 10px }",
			});
			await render(page, INLINE.cfg);
			await resetLog(page, "change");
			const norway = option(page, "Norway");
			const box = await norway.boundingBox();
			if (!box) throw new Error("Option is not rendered");

			await norway.locator("label").click({ force: true }); // The browser clicks the checkbox. Forced, as Playwright treats a <label> with an inert control as inert
			await expectState(page, { checked: ["no"] });
			await page.mouse.click(box.x + box.width - 3, box.y + box.height - 3); // In the padding, so <u-listbox> clicks the label
			await expectState(page, { checked: [] });
			await norway.locator("input").click({ force: true }); // Inert, so the press lands on the label
			await expectState(page, { checked: ["no"], focus: "list" });
			await settled(page);
			expect(await logged(page, "change")).toEqual(["no", "no", "no"]); // Once per press
		});

		test("follows links, by click, by Enter and from a link with focus", async ({
			page,
		}) => {
			await render(page, { ...INLINE_INPUT.cfg, type: "link" });
			const hash = () => page.evaluate(() => location.hash);
			await enter(page, INLINE_INPUT);
			await expectState(page, NONE);

			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("Enter");
			await expect.poll(hash).toBe("#se");
			await option(page, "Poland").click();
			await expect.poll(hash).toBe("#pl");
			await expectState(page, { focus: "input", ...at("Poland") }); // Continues from the clicked link, as it stays on the page

			await focusOption(page, "Germany"); // Like a screen reader can
			await expectState(page, at("Germany"));
			await page.keyboard.press("Enter");
			await expect.poll(hash).toBe("#de");
			await expect(page.locator(`${LIST} [aria-selected="true"]`)).toHaveCount(
				0,
			); // Followed, not selected
		});

		test("follows a link and closes, by Enter and by click", async ({
			page,
		}) => {
			const setup = POPOVER_INPUT;
			await render(page, { ...setup.cfg, type: "link" });
			const hash = () => page.evaluate(() => location.hash);

			await enter(page, setup);
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("Enter");
			await expect.poll(hash).toBe("#se");
			await expectState(page, { open: false, focus: "button", ...NONE });

			await enter(page, setup);
			await option(page, "Poland").click();
			await expect.poll(hash).toBe("#pl");
			await expectState(page, { open: false, focus: "button", ...NONE });
		});
	});
};
