// Content: <u-listboxcontent> rendered by the framework, which renders its own placeholder and keeps rendering, while the element
// renders what is selected into the same children. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import type { Page } from "@playwright/test";
import { settled } from "../../suite";
import { expect, test } from "../../test";
import { OUTSIDE_INPUT, POPOVER } from "../u-listbox.harness";
import {
	BUTTON,
	enter,
	expectState,
	option,
	type SuiteContext,
	update,
} from "./context";

const CONTENT = "#list-content";
const PLACEHOLDER = "#list-placeholder";
const ITEMS = `${CONTENT} [role="option"]`;

// The text of the item the element with focus points to, as items never get focus
const focused = (page: Page) =>
	page.evaluate(() => {
		const id = document.activeElement?.getAttribute("aria-activedescendant");
		return (id && document.getElementById(id)?.textContent?.trim()) || null;
	});

// What the <u-listboxcontent> inside the button shows: the text the framework rendered, whether it is shown, and what the element rendered
const inButton = (page: Page) =>
	page.locator(PLACEHOLDER).evaluate((el) => {
		const slot = el.shadowRoot?.querySelector("slot:not([name])");
		return {
			placeholder: Array.from(el.childNodes)
				.filter((node) => node.nodeType === Node.TEXT_NODE)
				.map((node) => node.textContent)
				.join("")
				.trim(),
			shown: !(slot as HTMLSlotElement).hidden,
			selected: Array.from(el.querySelectorAll("data"), (data) =>
				data.textContent?.trim(),
			),
			count: el.getAttribute("data-count"),
		};
	});

export const contentTests = ({ render }: SuiteContext) => {
	test.describe("content", () => {
		test("shows the placeholder from state while nothing is selected, and what is selected otherwise", async ({
			page,
		}) => {
			const none = { shown: true, selected: [], count: null };
			await render(page, {
				...POPOVER.cfg,
				controlled: true,
				placeholder: "None",
			});
			await expect
				.poll(() => inButton(page))
				.toEqual({
					...none,
					placeholder: "None",
				});

			await update(page, { checked: ["se"] });
			await expect
				.poll(() => inButton(page))
				.toEqual({
					placeholder: "None",
					shown: false,
					selected: ["Sweden"],
					count: null,
				});
			await update(page, { placeholder: "Ingen" }); // Updated by the framework while hidden
			await expect
				.poll(() => inButton(page))
				.toMatchObject({
					placeholder: "Ingen",
					selected: ["Sweden"],
				});

			await update(page, { checked: ["se", "pl"] });
			await expect
				.poll(() => inButton(page))
				.toEqual({
					placeholder: "Ingen",
					shown: false,
					selected: [],
					count: "2",
				});

			await update(page, { checked: [] });
			await expect
				.poll(() => inButton(page))
				.toEqual({
					...none,
					placeholder: "Ingen",
				});

			await update(page, { placeholder: null });
			await expect(page.locator(PLACEHOLDER)).toHaveCount(0);
			await expect(page.locator(BUTTON)).toHaveText("Choose");
		});

		test("only shows the number in the button when the items are right before it", async ({
			page,
		}) => {
			await render(page, {
				...POPOVER.cfg,
				content: true,
				placeholder: "None",
				checked: ["se"],
			});
			await expect(page.locator(ITEMS)).toHaveText(["Sweden"]);
			await expect(page.locator(PLACEHOLDER)).toHaveAttribute(
				"data-bridge",
				"",
			);
			await expect
				.poll(() => inButton(page))
				.toEqual({
					placeholder: "None",
					shown: false,
					selected: [],
					count: "1",
				});
		});

		for (const setup of [POPOVER, OUTSIDE_INPUT]) {
			test(`shows what is picked, and removes it by its item, with state following (${setup.name})`, async ({
				page,
			}) => {
				await render(page, {
					...setup.cfg,
					content: true,
					checked: ["no", "se"],
				});
				await expect(page.locator(ITEMS)).toHaveText(["Norway", "Sweden"]);

				await enter(page, setup);
				await option(page, "Poland").click();
				await expect(page.locator(ITEMS)).toHaveText([
					"Norway",
					"Sweden",
					"Poland",
				]);
				if (setup.cfg.input) await page.keyboard.press("Escape"); // Back to the input first, as the option picked is active
				await page.keyboard.press("Escape");
				await expectState(page, { open: false, focus: setup.owner });

				await page.keyboard.press("ArrowLeft");
				expect(await focused(page)).toBe("Poland");
				await page.keyboard.press("Backspace");
				await expectState(page, { checked: ["no", "se"] });
				await expect(page.locator(ITEMS)).toHaveText(["Norway", "Sweden"]);
				await expect.poll(() => focused(page)).toBe("Sweden");

				await update(page, { rewrite: 1 }); // Rendered again with the same state
				await settled(page);
				await expect(page.locator(ITEMS)).toHaveText(["Norway", "Sweden"]);
				expect(await focused(page)).toBe("Sweden");
			});
		}

		test("keeps the item when the consumer prevents the click on its checkbox", async ({
			page,
		}) => {
			await render(page, {
				...POPOVER.cfg,
				content: true,
				checked: ["se"],
				preventClick: true,
			});
			await page.locator(ITEMS).focus();
			await page.keyboard.press("Backspace");
			await settled(page);
			await expect(page.locator(ITEMS)).toHaveText(["Sweden"]);
			await expectState(page, { checked: ["se"] });
		});

		test("shows what is selected again when the framework renders it again", async ({
			page,
		}) => {
			await render(page, { ...POPOVER.cfg, content: true, checked: ["se"] });
			await expect(page.locator(ITEMS)).toHaveText(["Sweden"]);
			await update(page, { content: false });
			await expect(page.locator(CONTENT)).toHaveCount(0);
			await update(page, { content: true });
			await expect(page.locator(ITEMS)).toHaveText(["Sweden"]);
		});
	});
};
