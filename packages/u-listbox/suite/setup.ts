// Setup: roles, relations and which options there are. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import { expect, test } from "../../test";
import { HIDES, OPTIONS, SETUPS } from "../u-listbox.harness";
import {
	BUTTON,
	expectState,
	INPUT,
	isAndroid,
	LIST,
	OPTION,
	type SuiteContext,
} from "./context";

export const setupTests = ({ render }: SuiteContext) => {
	test.describe("setup", () => {
		for (const { name, owner, cfg } of SETUPS) {
			test(`sets roles and relations (${name})`, async ({ page }) => {
				await render(page, cfg);
				const list = page.locator(LIST);
				const options = page.locator(OPTION);
				const group = page.locator(`${LIST} ul`);
				const title = page.locator(`${LIST} strong`);
				const expanded = `${!cfg.popover}`; // A popover starts closed, and without one the options are always showing

				await expect(list).toHaveAttribute("role", "listbox");
				const label =
					cfg.button || cfg.input === "outside" ? "Country" : "Filter"; // Named by the <label> of the button, or without a button by the <label> or aria-label of the input
				await expect(list).toHaveAttribute(
					"aria-label",
					cfg.button || cfg.input ? label : "", // Without a button or an input there is no name to write, so the consumer names the list
				);
				await expect(list).toHaveAttribute(
					"tabindex",
					owner === "list" ? "0" : "-1", // Only a tab stop when it is the owner
				);
				if (isAndroid())
					await expect(list).not.toHaveAttribute("aria-multiselectable");
				else await expect(list).toHaveAttribute("aria-multiselectable", "true");

				await expect(options).toHaveText(OPTIONS.map(({ text }) => text));
				for (const option of await options.all()) {
					await expect(option).toHaveAttribute("aria-selected", "false");
					await expect(option).toHaveAttribute("tabindex", "-1");
					await expect(option.locator("input")).toHaveJSProperty("inert", true);
					await expect(option.locator("input")).toHaveJSProperty(
						"tabIndex",
						-1,
					);
				}

				await expect(group).toHaveAttribute("role", "group");
				await expect(title).toHaveAttribute("aria-hidden", "true"); // Otherwise announced both as text and as the name of the group
				await expect(group).toHaveAttribute(
					"aria-labelledby",
					(await title.getAttribute("id")) || "missing",
				);

				const controls = [cfg.button ? BUTTON : "", cfg.input ? INPUT : ""];
				const focusable = cfg.button ? BUTTON : cfg.input ? INPUT : LIST;
				await page.locator(focusable).focus(); // Controls are set up on connect, or on focus when the consumer renders or points them to the listbox later, like Angular binding id and popovertarget
				for (const selector of controls.filter(Boolean)) {
					const control = page.locator(selector);
					await expect(control).toHaveAttribute("role", "combobox");
					await expect(control).toHaveAttribute(
						"aria-controls",
						(await list.getAttribute("id")) || "missing", // Generated when the first control is set up
					);
					await expect(control).toHaveAttribute("aria-expanded", expanded);
				}
				if (cfg.input) {
					await expect(page.locator(INPUT)).toHaveAttribute(
						"autocomplete",
						"off",
					);
					await expect(page.locator(INPUT)).toHaveAttribute(
						"enterkeyhint",
						"done",
					);
					await expect(page.locator(INPUT)).toHaveAttribute(
						"aria-autocomplete",
						"list",
					);
				}
			});
		}

		test("is single select with radios", async ({ page }) => {
			test.skip(isAndroid(), "aria-multiselectable is not set on Android");
			await render(page, { type: "radio", checked: ["se"] });

			await expect(page.locator(LIST)).toHaveAttribute(
				"aria-multiselectable",
				"false",
			);
			await expectState(page, { checked: ["se"], selected: ["Sweden"] });
		});

		test("makes links the options, and leaves their items without a role", async ({
			page,
		}) => {
			await render(page, { type: "link" });
			const links = page.locator(`${LIST} a`);

			await expect(page.locator(OPTION)).toHaveCount(4);
			for (const link of await links.all()) {
				await expect(link).toHaveAttribute("role", "option");
				await expect(link).toHaveAttribute("tabindex", "-1");
				await expect(link).toHaveAttribute("aria-selected", "false"); // A link is followed, not selected
				await expect(link.locator("xpath=..")).toHaveAttribute("role", "none");
			}
		});

		for (const { name, type, patch } of HIDES) {
			test(`hides an option with a ${name}`, async ({ page }) => {
				const options = OPTIONS.map((option) =>
					option.key === "se" ? { ...option, ...patch } : option,
				);

				await render(page, { options, type });
				await expectState(page, { shown: ["Norway", "Germany", "Poland"] });
				await expect(page.locator(`${LIST} > li`).nth(1)).toHaveAttribute(
					"hidden",
					"",
				);
			});
		}
	});
};
