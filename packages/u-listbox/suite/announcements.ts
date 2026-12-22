// Announcements: the number of hits, announced through the live region when the options showing change. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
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

// Record every text the live region gets, as it is cleared again shortly after. Resolves to a function reading them.
// Observes the whole <body>, as the live region is only added by the first input event or announcement
export const recordSpoken = async (page: Page) => {
	await page.evaluate(() => {
		const root = document.documentElement;
		const LIVE = "[aria-live='assertive']";
		new MutationObserver((records) => {
			const live = records
				.flatMap((r) => [r.target, ...r.addedNodes])
				.map((n) => (n instanceof Element ? n : n.parentElement))
				.find((el) => el?.closest(LIVE))
				?.closest(LIVE);
			if (live)
				root.dataset.spoken = `${root.dataset.spoken || ""}|${live.textContent}`;
		}).observe(document.body, {
			childList: true,
			characterData: true,
			subtree: true,
		});
	});
	return () =>
		page.evaluate(() =>
			(document.documentElement.dataset.spoken || "")
				.split("|")
				.map((text) => text.trim())
				.filter(Boolean),
		);
};

export const announcementsTests = ({ render }: SuiteContext) => {
	test.describe("announcements", () => {
		test("announces the hits when typing pauses", async ({ page }) => {
			await render(page, INLINE_INPUT.cfg);
			await enter(page, INLINE_INPUT);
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

		test("announces the hits when the consumer renders other options, and not for typing that changes nothing showing", async ({
			page,
		}) => {
			const finland = [{ key: "fi", text: "Finland" }];
			await render(page, { ...INLINE_INPUT.cfg, nofilter: true });
			await enter(page, INLINE_INPUT);
			const spoken = await recordSpoken(page);

			await page.keyboard.press("f");
			await page.waitForTimeout(700); // Past the 500 ms an announcement waits
			expect(await spoken()).toEqual([]); // Nothing is filtered, so typing alone changes nothing showing
			await update(page, { options: finland }); // Like results from an API, after typing has paused
			await expectState(page, { shown: ["Finland"] });
			await expect.poll(spoken).toEqual(["1 hit"]);

			await update(page, { rewrite: 1 }); // Renders again with the same options
			await leave(page);
			await update(page, { options: [] }); // Not while focus is elsewhere
			await page.waitForTimeout(700);
			expect(await spoken()).toEqual(["1 hit"]);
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
