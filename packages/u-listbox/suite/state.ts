// State: what the consumer renders from its own state, and renders again, while <u-listbox> writes to the same elements.
// Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import { logged, resetLog, settled } from "../../suite";
import { expect, test } from "../../test";
import {
	HIDES,
	INLINE,
	INLINE_INPUT,
	OPTIONS,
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
	option,
	type SuiteContext,
	update,
} from "./context";

const ALL = OPTIONS.map(({ text }) => text);

export const stateTests = ({ render }: SuiteContext) => {
	test.describe("state", () => {
		test("selects what is checked from state, without a pick", async ({
			page,
		}) => {
			await render(page, { ...INLINE.cfg, controlled: true });
			await resetLog(page, "change");

			await update(page, { checked: ["se", "pl"] });
			await expectState(page, {
				checked: ["se", "pl"],
				selected: ["Sweden", "Poland"],
			});
			await update(page, { checked: ["no"] });
			await expectState(page, { checked: ["no"], selected: ["Norway"] });
			await update(page, { checked: [] });
			await expectState(page, { checked: [], selected: [] });
			expect(await logged(page, "change")).toEqual([]); // Not a pick
		});

		test("does not pick when the consumer prevents the click, until state accepts it", async ({
			page,
		}) => {
			await render(page, {
				...INLINE.cfg,
				controlled: true,
				preventClick: true, // How a consumer rejects a pick in every framework
			});
			await enter(page, INLINE);

			await option(page, "Sweden").click();
			await page.keyboard.press("Enter");
			await settled(page);
			await expectState(page, { checked: [], selected: [] }); // Not asserting on change, which React dispatches for a prevented click too
			await update(page, { checked: ["se"] }); // The consumer accepts
			await expectState(page, { checked: ["se"], selected: ["Sweden"] });
		});

		test("keeps what it wrote when the consumer renders again", async ({
			page,
		}) => {
			await render(page, { ...POPOVER_INPUT.cfg, checked: ["de"] });
			const list = page.locator(LIST);
			const written = async () => {
				await expectState(page, {
					open: true,
					focus: "input",
					value: "o",
					shown: ["Norway", "Poland"],
					selected: ["Germany"],
					...at("input", "Poland"),
				});
				await expect(list).toHaveAttribute("role", "listbox");
				await expect(option(page, "Poland")).toHaveAttribute("tabindex", "-1");
				await expect(page.locator(BUTTON)).toHaveAttribute("role", "combobox");
				await expect(page.locator(INPUT)).toHaveAttribute(
					"aria-controls",
					(await list.getAttribute("id")) || "missing",
				);
			};

			await enter(page, POPOVER_INPUT);
			await page.keyboard.press("o");
			await page.keyboard.press("ArrowDown");
			await written();
			await update(page, { rewrite: 1 }); // Renders again with the same options
			await settled(page);
			await written();
		});

		test("follows the text of an option changed in place", async ({ page }) => {
			await render(page, INLINE_INPUT.cfg);
			const renamed = (text: string) =>
				OPTIONS.map((opt) => (opt.key === "pl" ? { ...opt, text } : opt));

			await enter(page, INLINE_INPUT);
			await page.keyboard.press("o");
			await page.keyboard.press("ArrowDown");
			await expectState(page, {
				shown: ["Norway", "Poland"],
				...at("input", "Poland"),
			});
			await update(page, { options: renamed("Polen") }); // Same element, as the key is the same
			await expectState(page, {
				shown: ["Norway", "Polen"],
				...at("input", "Polen"), // Still the active option
			});
			await update(page, { options: renamed("Tsjekkia") }); // No longer contains what is typed
			await expectState(page, { shown: ["Norway"], ...at("input", "Norway") });
		});

		test("starts over on options replaced by new elements while open", async ({
			page,
		}) => {
			await render(page, { ...POPOVER_INPUT.cfg, nofilter: true });
			await enter(page, POPOVER_INPUT);
			await page.keyboard.press("PageDown"); // Not End, which moves the caret in the input
			await expectState(page, at("input", "Poland"));

			await update(page, {
				checked: ["fr"],
				options: [
					{ key: "fi", text: "Finland" },
					{ key: "fr", text: "France" },
				],
			}); // New keys, like the results of a search
			await expectState(page, {
				open: true,
				focus: "input",
				shown: ["Finland", "France"],
				...at("input", "France"), // The selected of the new options
			});
			await update(page, { options: [] }); // Like a search without results
			await expectState(page, { shown: [], ...NONE });
		});

		for (const { name, type, patch } of HIDES) {
			test(`hides and shows an option from state by a ${name}, also with data-nofilter`, async ({
				page,
			}) => {
				const options = (hide: boolean) =>
					OPTIONS.map((option) =>
						hide && option.key === "se" ? { ...option, ...patch } : option,
					);

				await render(page, {
					...INLINE_INPUT.cfg,
					type,
					nofilter: true,
					value: "zz", // In none of the options, which are left to the consumer to hide
				});
				await expectState(page, { value: "zz", shown: ALL });
				await update(page, { options: options(true) });
				await expectState(page, { shown: ["Norway", "Germany", "Poland"] });
				await update(page, { options: options(false) });
				await expectState(page, { shown: ALL });
			});
		}

		test("filters on a value rendered from state on mount", async ({
			page,
		}) => {
			await render(page, { ...INLINE_INPUT.cfg, value: "o" });
			await expectState(page, { value: "o", shown: ["Norway", "Poland"] });
		});

		test("filters on a value written from state", async ({ page }) => {
			await render(page, INLINE_INPUT.cfg);
			await expectState(page, { shown: ALL });
			await update(page, { value: "o" }); // Like a consumer emptying or prefilling the input
			await expectState(page, { value: "o", shown: ["Norway", "Poland"] });
			await update(page, { value: "" });
			await expectState(page, { value: "", shown: ALL });
		});
	});
};
