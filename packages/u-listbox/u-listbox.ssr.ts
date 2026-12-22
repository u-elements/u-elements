/**
 * Server rendering of <u-listbox> in every framework: each page (frameworks/<name>/ssr.u-listbox.*) is rendered in Node
 * by its server entry, upgraded by the elements, and hydrated when the test calls window.ssrHydrate, see frameworks/vite.ssr.ts.
 * Run by playwright.ssr.config.ts, as npm run test:ssr or npm run test:ssr:<name>, and never by npm test
 */
import type { Page } from "@playwright/test";
import { settled } from "../suite";
import { expect, type Framework, test } from "../test";
import { enter, expectState, option } from "./suite/context";
import { type HarnessPatch, OPTIONS, type Setup } from "./u-listbox.harness";

const TEXT = Object.fromEntries(OPTIONS.map(({ key, text }) => [key, text]));
const FORM = "#list-form"; // With data-checked rendered from the state of the framework
const ITEM = "data[slot]"; // Rendered by <u-listboxcontent>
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
const SETUPS = [PLACEHOLDER_SETUP, BUTTON_SETUP, OUTSIDE_SETUP];
const CHECKED = [[], ["no"], ["no", "se"]]; // Nothing, one and several selected, as the button shows each differently

// Each page renders the markup the docs recommend for its framework, where it needs any:
// - React fails to hydrate the children <u-listboxcontent> adds, and renders everything again, so its content is rendered by dangerouslySetInnerHTML
// - Vue warns about the same children, so <u-listboxcontent> has data-allow-mismatch. Vue still removes the copy of the selected option
//   next to the placeholder when it hydrates, and <u-listboxcontent> renders it again
// - Preact removes the same children without telling, and <u-listboxcontent> renders them again, so its content is rendered by dangerouslySetInnerHTML
// - Svelte stops hydrating, and renders everything again, when it finds the copy of the selected option in a <u-listboxcontent> with content from an expression, so that element is rendered by {@html}
// - Qwik refuses, in development, to render a custom element in a <button> on the server, so what is in the <button> is rendered by dangerouslySetInnerHTML.
//   Qwik sets it again the first time it renders in the browser, so that <u-listboxcontent> is replaced once, and then kept
// - Solid and Angular need nothing
const REHYDRATED: Partial<Record<Framework, string>> = { vue: ITEM }; // What is rendered again when hydrating
const REPLACED: Partial<Record<Framework, string>> = { qwik: PLACEHOLDER }; // What is rendered again after
const REPORTS: Framework[] = ["react", "vue", "svelte"]; // The frameworks telling about a mismatch without their markup

// What is selected is shown by <u-listbox> and each <u-listboxcontent>
const expectSelected = async (
	page: Page,
	setup: Setup,
	checked: string[],
	open = false,
) => {
	const texts = checked.map((key) => TEXT[key]);
	await expectState(page, { open, checked, selected: texts });
	if (setup.cfg.content) await expect(page.locator(ITEMS)).toHaveText(texts);
	if (setup.cfg.placeholder) {
		const placeholder = page.locator(PLACEHOLDER);
		const bridge = !!setup.cfg.content; // Only the number, as the items are right before the button
		const count = bridge || checked.length > 1 ? checked.length : 0; // Otherwise one option is shown as its copy
		await expect(placeholder).toHaveText(
			`Choose${!bridge && checked.length === 1 ? texts[0] : ""}`,
		); // The placeholder is kept, and hidden by its slot while something is selected
		if (count)
			await expect(placeholder).toHaveAttribute("data-count", `${count}`);
		else await expect(placeholder).not.toHaveAttribute("data-count");
	}
};

// The framework still owns the state, and <u-listbox> the rest. Resolves to what then is checked
const pick = async (page: Page, setup: Setup, checked: string[]) => {
	await enter(page, setup);
	await option(page, "Poland").click();
	const next = [...checked, "pl"];
	await expectSelected(page, setup, next, true);
	return next;
};

// Opens the page, and resolves to every warning, error and exception from then on, as each framework reports a mismatch its own way
const goto = async (page: Page, cfg: HarnessPatch) => {
	const errors: string[] = [];
	page.on("console", (msg) => {
		const type = msg.type();
		if (type === "warning" || type === "error")
			errors.push(`${type}: ${msg.text()}`);
	});
	page.on("pageerror", (error) => errors.push(`${error}`));
	await page.goto(`/?cfg=${encodeURIComponent(JSON.stringify(cfg))}`);
	await page.waitForFunction(() => !!window.ssrHydrate);
	return errors;
};

// Hydrates, and waits for what the framework and the elements do after
const hydrate = async (page: Page) => {
	await page.evaluate(async () => {
		await window.ssrHydrate?.();
	});
	await settled(page);
};

// Marks every element in the form from the server, so an element rendered again in the browser is told by missing the mark
const mark = (page: Page) =>
	page.evaluate(() => {
		for (const el of document.querySelectorAll("#list-form *"))
			Object.assign(el, { ssr: true });
	});

// Every element in the form, as the page is all in it, and whether it is rendered again
const elements = (page: Page, not = ":root") =>
	page.evaluate(
		(not) =>
			Array.from(
				document.querySelectorAll(`#list-form *:not(${not})`),
				(el) => `${"ssr" in el ? "" : "new "}${el.nodeName.toLowerCase()}`,
			),
		not,
	);

test.describe("ssr", () => {
	for (const setup of SETUPS)
		for (const checked of CHECKED)
			test(`hydrates what the server rendered, and works after, with ${checked.length} selected (${setup.name})`, async ({
				page,
				framework,
			}) => {
				const errors = await goto(page, { ...setup.cfg, checked, ssr: true });
				const form = page.locator(FORM);

				// The markup from the server, upgraded by the elements before the framework runs
				await expect(form).toHaveAttribute("data-checked", checked.join());
				await expectSelected(page, setup, checked);
				await mark(page);
				const server = await elements(page, REHYDRATED[framework]);

				await hydrate(page);
				expect(errors).toEqual([]);
				expect(await elements(page, REHYDRATED[framework])).toEqual(server); // Nothing is rendered again, and nothing is removed
				await expectSelected(page, setup, checked);

				// The framework owns the state from here, and keeps the elements from the server
				const own = [ITEM, REPLACED[framework]].filter(Boolean).join();
				const kept = await elements(page, own);
				const next = await pick(page, setup, checked);
				await expect(form).toHaveAttribute("data-checked", next.join());
				expect(await elements(page, own)).toEqual(kept);
				expect(errors).toEqual([]);
			});

	// So the tests above can not pass by missing what goes wrong
	test("reports a mismatch without the recommended markup", async ({
		page,
		framework,
	}) => {
		test.skip(
			!REPORTS.includes(framework),
			"Solid and Angular need no other markup, Qwik stops rendering on the server without it, and Preact never tells",
		);
		const cfg = { ...PLACEHOLDER_SETUP.cfg, checked: ["no"] };
		const errors = await goto(page, cfg);
		await hydrate(page);
		expect(errors).not.toEqual([]);
	});
});
