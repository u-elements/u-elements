// Announcements: the number of hits, announced through the live region when typing pauses. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import type { Page } from "@playwright/test";
import { expect, test } from "../../test";
import { INLINE_INPUT } from "../u-listbox.harness";
import {
	enter,
	expectState,
	leave,
	type SuiteContext,
	update,
} from "./context";

// Record every text the live region gets, as it is cleared again shortly after. Resolves to a function reading them
export const recordSpoken = async (page: Page) => {
	const live = page.locator("[aria-live='assertive']");
	await live.evaluate((el) => {
		new MutationObserver(() => {
			el.dataset.spoken = `${el.dataset.spoken || ""}|${el.textContent}`;
		}).observe(el, { childList: true, characterData: true, subtree: true });
	});
	return () =>
		live.evaluate((el) =>
			(el.dataset.spoken || "")
				.split("|")
				.map((text) => text.trim())
				.filter(Boolean),
		);
};

export const announcementsTests = ({ render }: SuiteContext) => {
	test.describe("announcements", () => {
		test("announces the hits when typing pauses", async ({ page }) => {
			await render(page, INLINE_INPUT.cfg);
			await enter(page, INLINE_INPUT); // Focus creates the live region
			const spoken = await recordSpoken(page);

			await page.keyboard.type("or"); // One announcement for both characters
			await expectState(page, { shown: ["Norway"] });
			await expect.poll(spoken).toEqual(["1 hit"]);
			await page.keyboard.press("Backspace");
			await expect.poll(spoken).toEqual(["1 hit", "2 hits"]);
			await page.keyboard.type("zz");
			await expect.poll(spoken).toEqual(["1 hit", "2 hits", "0 hits"]);
		});

		test("announces with the texts of --sr-hit and --sr-hits", async ({
			page,
		}) => {
			await page.addStyleTag({
				content: `body { --sr-hit: "treff"; --sr-hits: "treff totalt" }`, // Inherited, so a translation can be set once on an ancestor
			});
			await render(page, INLINE_INPUT.cfg);
			await enter(page, INLINE_INPUT);
			const spoken = await recordSpoken(page);

			await page.keyboard.press("o");
			await expect.poll(spoken).toEqual(["2 treff totalt"]);
			await page.keyboard.press("r");
			await expect.poll(spoken).toEqual(["2 treff totalt", "1 treff"]);
		});

		test("announces the hits again when the consumer renders other options later", async ({
			page,
		}) => {
			const finland = [{ key: "fi", text: "Finland" }];
			await render(page, { ...INLINE_INPUT.cfg, nofilter: true });
			await enter(page, INLINE_INPUT);
			const spoken = await recordSpoken(page);

			await page.keyboard.press("f");
			await expect.poll(spoken).toEqual(["4 hits"]); // Nothing is filtered, so what the consumer has rendered so far
			await update(page, { options: finland }); // Like results from an API, after typing has paused
			await expectState(page, { shown: ["Finland"] });
			await expect.poll(spoken).toEqual(["4 hits", "1 hit"]);

			await update(page, { rewrite: 1 }); // Renders again with the same options
			await leave(page);
			await update(page, { options: [] }); // Not while focus is elsewhere
			await page.waitForTimeout(700);
			expect(await spoken()).toEqual(["4 hits", "1 hit"]);
		});

		test("does not announce once focus has left the input", async ({
			page,
		}) => {
			await render(page, INLINE_INPUT.cfg);
			await enter(page, INLINE_INPUT);
			const spoken = await recordSpoken(page);

			await page.keyboard.press("o");
			await leave(page);
			await page.waitForTimeout(700); // Past the 500 ms the announcement waits for typing to pause
			expect(await spoken()).toEqual([]);
		});
	});
};
