// Setup: roles, relations and which options there are. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
import { expect, test } from "../../test";
import { OPTIONS, SETUPS } from "../u-listbox.harness";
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
				const group = page.locator(`${LIST} li ul`);
				const title = page.locator(`${LIST} strong`);
				const expanded = `${!cfg.popover}`; // A popover starts closed, and without one the options are always showing

				await expect(list).toHaveAttribute("role", "listbox");
				await expect(page.locator(`${LIST} > ul`)).toHaveAttribute(
					"role",
					"none",
				); // The <u-listbox> is the listbox
				if (cfg.button || cfg.input)
					await expect(list).toHaveAttribute("aria-label", "options"); // From --sr-options, as a control names itself, and the listbox is named apart from it
				else await expect(list).not.toHaveAttribute("aria-label"); // Without a control there is no name to write, so the consumer names the list
				if (owner === "list")
					await expect(list).toHaveAttribute("tabindex", "0");
				else await expect(list).not.toHaveAttribute("tabindex"); // Only a tab stop when it is the owner, and not focusable otherwise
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
				await page.locator(focusable).focus(); // Controls are set up on connect, or on focus when the consumer renders or points them to the listbox later, like Angular binding id and aria-controls
				for (const selector of controls.filter(Boolean)) {
					const control = page.locator(selector);
					await expect(control).toHaveAttribute("role", "combobox");
					await expect(control).toHaveAttribute("aria-controls", "list"); // The consumer's, left alone
					const inside =
						selector === INPUT && cfg.input === "inside" && cfg.popover; // Always expanded in the popover, as the listbox is next to it
					await expect(control).toHaveAttribute(
						"aria-expanded",
						inside ? "true" : expanded,
					);
				}
				if (cfg.input) {
					await expect(page.locator(INPUT)).toHaveAttribute(
						"autocomplete",
						"off",
					);
					const inside = cfg.input === "inside" && cfg.popover; // Enter picks there, while it submits from an input outside the popover, or without one
					if (inside)
						await expect(page.locator(INPUT)).toHaveAttribute(
							"enterkeyhint",
							"done",
						);
					else
						await expect(page.locator(INPUT)).not.toHaveAttribute(
							"enterkeyhint",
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
	});
};
