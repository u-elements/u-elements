// Hydrate: server markup hydrated after <u-listbox> has upgraded it, with the markup the docs recommend. Part of the shared u-listbox suite, see ../u-listbox.suite.ts
// Only React and Vue render to a string in the harness, see hydrate in frameworks/react/harness.tsx and frameworks/vue/harness.ts
import type { Page } from "@playwright/test";
import { harnessHelpers } from "../../suite";
import { expect, test } from "../../test";
import {
	type HarnessConfig,
	type HarnessPatch,
	OPTIONS,
	type Setup,
} from "../u-listbox.harness";
import { enter, expectState, option, type SuiteContext } from "./context";

const { hydrate } = harnessHelpers<HarnessConfig>();
const TEXT = Object.fromEntries(OPTIONS.map(({ key, text }) => [key, text]));
const ITEMS = '#list-content [role="option"]';
const PLACEHOLDER = "#list-placeholder";

// Every way <u-listboxcontent> adds children before hydration: items before the button or the input, and the copy of an option inside the button
const PLACEHOLDER_SETUP: Setup = {
	name: "popover with placeholder in the button",
	owner: "input",
	cfg: { popover: true, button: true, input: "inside", placeholder: "Choose" },
};
const BUTTON_SETUP: Setup = {
	name: "popover with items before the button",
	owner: "input",
	cfg: {
		popover: true,
		button: true,
		input: "inside",
		content: true,
		placeholder: "Choose",
	},
};
const OUTSIDE_SETUP: Setup = {
	name: "popover with outside input",
	owner: "input",
	cfg: { popover: true, input: "outside", content: true },
};

// Hydrates, and resolves to every error the framework recovered from or logged about hydration
const hydrateErrors = async (page: Page, cfg: HarnessPatch) => {
	const logged: string[] = [];
	page.on("console", (msg) => {
		if (/hydrat/i.test(msg.text())) logged.push(`${msg.type()}: ${msg.text()}`);
	});
	const recovered = await hydrate(page, cfg);
	return [...recovered, ...logged];
};

export const hydrateTests = (_ctx: SuiteContext) => {
	test.describe("hydrate", () => {
		test.beforeEach(({ framework }) => {
			test.skip(
				framework !== "react" && framework !== "vue",
				"Only React and Vue render to a string in the harness",
			);
		});

		for (const setup of [PLACEHOLDER_SETUP, BUTTON_SETUP, OUTSIDE_SETUP])
			for (const checked of [[], ["no"], ["no", "se"]])
				test(`hydrates without mismatches, and works after, with ${checked.length} selected (${setup.name})`, async ({
					page,
				}) => {
					const errors = await hydrateErrors(page, {
						...setup.cfg,
						checked,
						ssr: true,
					});
					expect(errors).toEqual([]);
					await expectState(page, {
						open: false,
						checked,
						selected: checked.map((key) => TEXT[key]),
					});
					const texts = checked.map((key) => TEXT[key]);
					if (setup.cfg.content)
						await expect(page.locator(ITEMS)).toHaveText(texts);
					if (setup.cfg.placeholder) {
						const placeholder = page.locator(PLACEHOLDER);
						const bridge = !!setup.cfg.content; // Only the number, as the items are right before the button
						const count = bridge || checked.length > 1 ? checked.length : 0; // Otherwise one option is shown as its copy
						await expect(placeholder).toHaveText(
							`Choose${!bridge && checked.length === 1 ? texts[0] : ""}`,
						); // The placeholder is kept, and hidden by its slot while something is selected
						if (count)
							await expect(placeholder).toHaveAttribute(
								"data-count",
								`${count}`,
							);
						else await expect(placeholder).not.toHaveAttribute("data-count");
					}

					// The framework still owns the state, and <u-listbox> the rest
					await enter(page, setup);
					await option(page, "Poland").click();
					const next = [...checked, "pl"];
					await expectState(page, {
						open: true,
						checked: next,
						selected: next.map((key) => TEXT[key]),
					});
					if (setup.cfg.content)
						await expect(page.locator(ITEMS)).toHaveText(
							next.map((key) => TEXT[key]),
						);
				});

		// So the test above can not pass by missing what goes wrong
		test("reports mismatches without the recommended markup", async ({
			page,
		}) => {
			const errors = await hydrateErrors(page, {
				...PLACEHOLDER_SETUP.cfg,
				checked: ["no"],
			});
			expect(errors).not.toEqual([]);
		});
	});
};
