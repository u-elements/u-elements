import type { Page } from "@playwright/test";
import { expectNoAxeViolations, gotoHarness, settled } from "../suite";
import { expect, test } from "../test";
import { recordSpoken } from "./suite/announcements";
import {
	at,
	BUTTON,
	enter,
	expectState,
	fixTime,
	INPUT,
	LIST,
	LISTBOX,
	NONE,
	option,
	renderHarness,
} from "./suite/context";
import type { UHTMLListboxElement } from "./u-listbox";
import {
	type HarnessPatch,
	INLINE,
	INLINE_INPUT,
	OUTSIDE_INPUT,
	POPOVER,
	POPOVER_INPUT,
	SETUPS,
} from "./u-listbox.harness";
import { listboxSuite } from "./u-listbox.suite";

/**
 * Runs the shared suite (u-listbox.suite.ts) against the vanilla DOM harness page
 * (frameworks/vanilla/test.html?component=u-listbox), uncontrolled by default so the browser
 * manages what is checked, as controlled mode is covered by every framework suite.
 *
 * The tests below need raw DOM access and have no equivalent in the harness.
 */
const HARNESS = "frameworks/vanilla/test.html?component=u-listbox";
listboxSuite({ url: HARNESS, defaults: { controlled: false } });

declare global {
	interface Window {
		__announced: string[]; // Kept by the u-listboxcontent tests, as the text to announce is only set for a moment
		__clicks: string[]; // Kept by the u-listboxcontent tests without a <u-listbox>
		__labels: (string | null)[]; // Kept by the u-listboxcontent tests, as the name announcing the last removal is only set for a moment
		__listbox: UHTMLListboxElement; // Kept by the disconnect test, to connect it again
		__root: ShadowRoot; // Set by the shadow root tests, as locators can not reach into a closed shadow root
		__selected: string; // Set by the radio text selection test, as what is selected is gone once the popover closes
		__toggled: boolean; // Set by the closed shadow root tests, as the toggle event of a popover can arrive late
	}
}

// Axe scans of each setup and state. Here and not in the shared suite, as the markup comes from the component and does not differ between frameworks
test.describe("axe", () => {
	const render = (page: Page, cfg: HarnessPatch) =>
		renderHarness(page, cfg, { controlled: false });
	const scan = (page: Page, { input }: HarnessPatch = {}) =>
		expectNoAxeViolations(
			page,
			"#list-form",
			input === "outside" ? ["aria-allowed-role"] : [], // Axe does not allow <input> with list and role="combobox" in the same time
		);
	test.beforeEach(({ page }) => gotoHarness(page, HARNESS));

	for (const setup of SETUPS) {
		test(`${setup.name}, before and after picking`, async ({ page }) => {
			await render(page, { ...setup.cfg, checked: ["se"] });
			await expectState(page, { selected: ["Sweden"] });
			await scan(page, setup.cfg);

			await enter(page, setup);
			const presses = setup.cfg.input ? 3 : 1; // From none with an input, otherwise from the selected option
			for (let i = 0; i < presses; i++) await page.keyboard.press("ArrowDown");
			await page.keyboard.press("Enter");
			await expectState(page, {
				open: true,
				checked: ["se", "de"],
				...at("Germany"),
			});
			await scan(page, setup.cfg); // With an active option
		});
	}

	test("filtered, with and without hits", async ({ page }) => {
		await render(page, POPOVER_INPUT.cfg);
		await enter(page, POPOVER_INPUT);
		await page.keyboard.press("o");
		await expectState(page, { shown: ["Norway", "Poland"] });
		await scan(page);
		await page.keyboard.type("zz");
		await expectState(page, { shown: [] });
		await scan(page);
	});

	test("radios", async ({ page }) => {
		await render(page, { ...POPOVER.cfg, type: "radio", checked: ["pl"] });
		await enter(page, POPOVER);
		await expectState(page, at("Poland"));
		await scan(page);
	});

	test("links", async ({ page }) => {
		await render(page, { ...INLINE_INPUT.cfg, type: "link" });
		await enter(page, INLINE_INPUT);
		await page.keyboard.press("ArrowDown");
		await expectState(page, at("Norway"));
		await scan(page);
	});
});

// The text of the item the element with focus points to, otherwise the id or text of the element with focus. Also inside a shadow root
const focused = (page: Page) =>
	page.evaluate(() => {
		let el = document.activeElement;
		while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
		const id = el?.getAttribute("aria-activedescendant");
		const root = el?.getRootNode() as Document | ShadowRoot | undefined;
		const item = id ? root?.getElementById(id) : null;
		if (item?.closest("u-listboxcontent")) return item.textContent?.trim();
		return el?.id || el?.textContent?.trim();
	});

const mount = (page: Page, html: string) =>
	page.evaluate((markup) => {
		document.body.innerHTML = markup;
	}, html);

// An option as the consumer writes it
const li = (text: string, attrs = "", type = "checkbox") =>
	`<li><label><input type="${type}" name="list" value="${text}" ${attrs}>${text}</label></li>`;
const group = (title: string, options: string) =>
	`<li><strong>${title}</strong><ul>${options}</ul></li>`;
const COUNTRIES = `${li("Norway")}${li("Sweden")}${li("Poland")}`;

// The same ids as the harness pages, so the helpers of the suite can read the state
const popover = (options = COUNTRIES, attrs = "") => `
	<button type="button" id="list-button" popovertarget="list-popover" aria-controls="list">Choose</button>
	<div id="list-popover" popover>
		<input type="text" id="list-input" aria-controls="list" aria-label="Filter">
		<u-listbox id="list" ${attrs}><ul>${options}</ul></u-listbox>
	</div>
	<input id="list-after" aria-label="After">`;
const POPOVER_DIV = "#list-popover";

// An input outside the popover, which is the <u-listbox> itself
const outside = (value = "", type = "text") => `
	<input type="${type}" id="list-input" aria-controls="list" aria-label="Filter" value="${value}">
	<u-listbox id="list" popover><ul>${COUNTRIES}</ul></u-listbox>
	<input id="list-after" aria-label="After">`;

// The text of every highlighted match
const matches = (page: Page) =>
	page.evaluate(() =>
		Array.from(CSS.highlights.get("mark") || [], (match) => {
			const range = new Range();
			range.setStart(match.startContainer, match.startOffset);
			range.setEnd(match.endContainer, match.endOffset);
			return range.toString();
		}),
	);

test.describe("DOM", () => {
	test.beforeEach(async ({ page }) => {
		await page.goto("test.html");
	});

	test("matches snapshot", async ({ page }) => {
		const options = `
			${li("Norway", "checked")}
			${group("Central Europe", li("Poland"))}
			<li><a href="#sweden">Sweden</a></li>`;
		await mount(page, popover(options));
		await expect(page.locator(BUTTON)).toHaveAttribute("role", "combobox");
		await expect(option(page, "Sweden")).toHaveCount(1);
		expect(await page.locator("body").innerHTML()).toMatchSnapshot("u-listbox");
	});

	test("is defined, along with u-listboxcontent", async ({ page }) => {
		const defined = await page.evaluate(() => {
			const listbox = document.createElement("u-listbox");
			const content = document.createElement("u-listboxcontent");
			return [
				listbox instanceof (customElements.get("u-listbox") as typeof Element),
				content instanceof
					(customElements.get("u-listboxcontent") as typeof Element),
				!!listbox.shadowRoot,
			];
		});
		expect(defined).toEqual([true, true, true]);
	});

	test("keeps a declarative shadow root, with its style", async ({ page }) => {
		await page.evaluate(async () => {
			const { UHTMLListboxShadowRoot } = await import(
				"/packages/u-listbox/u-listbox.ts" as string
			);
			document.body.setHTMLUnsafe(`
				<u-listbox id="list">${UHTMLListboxShadowRoot}<ul><li><label><input type="checkbox">Norway</label></li></ul></u-listbox>
				<u-listbox id="other" popover>${UHTMLListboxShadowRoot}<ul><li><label><input type="checkbox">Sweden</label></li></ul></u-listbox>`);
		});
		const shadow = await page.locator(LISTBOX).evaluate((el) => ({
			slots: el.shadowRoot?.querySelectorAll("slot").length,
			styles: el.shadowRoot?.querySelectorAll("style").length,
			sheets: el.shadowRoot?.adoptedStyleSheets.length, // Not styled again, as the template brought the style
		}));

		expect(shadow).toEqual({ slots: 1, styles: 1, sheets: 0 });
		await expect(page.locator(LISTBOX)).toHaveCSS("display", "block");
		await expect(page.locator("#other")).toBeHidden();
	});

	// Driven through window.__root with the keyboard, as locators can not reach into a closed shadow root.
	// Not also in an open one, which takes the same path, as the root is found by getRootNode
	const mode = "closed";
	test("works inside a closed shadow root", async ({ page, browserName }) => {
		await mount(page, `<div id="host"></div>`);
		await page.evaluate(
			([markup, mode]) => {
				const host = document.getElementById("host") as HTMLElement;
				window.__root = host.attachShadow({ mode });
				window.__root.innerHTML = markup;
			},
			[popover(), mode] as const,
		);
		const read = () =>
			page.evaluate(() => {
				const root = window.__root;
				const id = (name: string) => root.getElementById(name) as HTMLElement;
				const text = (el?: Element | null) => el?.textContent?.trim();
				const pointer = id("list-input").getAttribute("aria-activedescendant");
				return {
					open: id("list-popover").matches(":popover-open"),
					focus: root.activeElement?.id,
					active: text(root.querySelector("[data-activedescendant]")),
					pointer: text(pointer ? id(pointer) : null),
					checked: Array.from(
						root.querySelectorAll<HTMLInputElement>("li input:checked"),
						(input) => input.value,
					),
					role: id("list-button").getAttribute("role"),
				};
			});

		await page.evaluate(() =>
			window.__root.getElementById("list-button")?.focus(),
		);
		await page.keyboard.press("ArrowDown");
		await expect.poll(read).toEqual({
			open: true,
			focus: "list-input",
			active: "Norway",
			pointer: "Norway",
			checked: [],
			role: "combobox",
		});
		await page.keyboard.press("o"); // Filters to Norway and Poland
		await page.keyboard.press("ArrowUp");
		await page.keyboard.press("Enter");
		await expect
			.poll(read)
			.toMatchObject({ active: "Poland", checked: ["Poland"] });
		await page.keyboard.press("Escape"); // Back to the input first, as an option is active
		await expect
			.poll(read)
			.toMatchObject({ open: true, focus: "list-input", active: undefined });
		await page.keyboard.press("Escape");
		await expect.poll(read).toMatchObject({
			open: false,
			active: undefined,
			pointer: undefined,
		});
		if (browserName !== "chromium")
			await expect.poll(read).toMatchObject({ focus: "list-button" }); // Chromium does not return focus to an element in a shadow root when a popover closes, also without <u-listbox>
	});

	test("closes and has no active option when focus leaves, inside a closed shadow root", async ({
		page,
	}) => {
		await mount(
			page,
			`<div id="host"></div><p id="far" style="margin-top: 50vh">Far</p>`,
		);
		const attach = (markup: string) =>
			page.evaluate(
				([markup, mode]) => {
					const host = document.getElementById("host") as HTMLElement;
					if (window.__root?.host !== host)
						window.__root = host.attachShadow({ mode }); // Once, as a closed root is not reachable from host.shadowRoot
					window.__root.innerHTML = markup;
				},
				[markup, mode] as const,
			);
		const focus = (id: string) =>
			page.evaluate((id) => window.__root.getElementById(id)?.focus(), id);
		const read = () =>
			page.evaluate(() => {
				const root = window.__root;
				const popover = root.getElementById("list-popover") as HTMLElement;
				return {
					open: popover.hasAttribute("popover")
						? popover.matches(":popover-open")
						: true,
					focus: root.activeElement?.id,
					active: root.querySelectorAll("[data-activedescendant]").length,
					pointers: root.querySelectorAll("[aria-activedescendant]").length,
				};
			});
		const opened = {
			open: true,
			focus: "list-input",
			active: 1,
			pointers: 3, // <u-listbox>, the button and the input
		};
		const left = { open: false, focus: "list-after", active: 0, pointers: 0 };

		await attach(popover());
		await focus("list-button");
		await page.keyboard.press("ArrowDown");
		await expect.poll(read).toEqual(opened);
		await page.keyboard.press("Tab");
		await expect.poll(read).toEqual(left);

		// A press inside that is released outside the shadow root, without a click, is over
		await focus("list-button");
		await page.keyboard.press("ArrowDown");
		await expect.poll(read).toEqual(opened);
		const from = await page.evaluate(() => {
			const { x, y } = (
				window.__root.querySelector("li") as HTMLElement
			).getBoundingClientRect();
			return { x: x + 5, y: y + 5 };
		});
		const to = await page.locator("#far").boundingBox();
		if (!to) throw new Error("Far is not rendered");
		await page.mouse.move(from.x, from.y);
		await page.mouse.down();
		await page.mouse.move(to.x + 5, to.y + 5);
		await page.mouse.up();
		await settled(page);
		await expect
			.poll(read)
			.toMatchObject({ open: true, active: 1, pointers: 3 }); // Still open, with focus where the press left it, i.e. on the option
		await focus("list-input");
		await page.keyboard.press("Tab");
		await expect.poll(read).toEqual(left);

		await attach(popover().replace(" popover>", ">"));
		await focus("list-input");
		await page.keyboard.press("ArrowDown");
		await expect.poll(read).toEqual(opened);
		await focus("list-after");
		await expect.poll(read).toEqual({ ...left, open: true });
	});

	// A shadow root gets no focus event when focus lands outside it, so leaving the root is its own case
	test("closes and has no active option when focus moves outside a closed shadow root", async ({
		page,
	}) => {
		await mount(
			page,
			`<div id="host"></div><input id="outside" aria-label="Outside">`,
		);
		await page.evaluate(
			([markup, mode]) => {
				const host = document.getElementById("host") as HTMLElement;
				window.__root = host.attachShadow({ mode });
				window.__root.innerHTML = markup;
			},
			[popover(), mode] as const,
		);
		const read = () =>
			page.evaluate(() => {
				const root = window.__root;
				return {
					open: !!root.querySelector(":popover-open"),
					active: root.querySelectorAll("[data-activedescendant]").length,
					pointers: root.querySelectorAll("[aria-activedescendant]").length,
				};
			});

		await page.evaluate(() =>
			window.__root.getElementById("list-button")?.focus(),
		);
		await page.keyboard.press("ArrowDown");
		await expect.poll(read).toEqual({ open: true, active: 1, pointers: 3 });
		await page.locator("#outside").focus(); // Like Tab out of the last element in the root
		await expect.poll(read).toEqual({ open: false, active: 0, pointers: 0 });
	});

	// Focus on an element around the shadow host arrives through blur, as the shadow root gets no focus event for it, and contains() does not reach across the shadow boundary
	test("stays open when a press moves focus to a focusable element around a closed shadow root", async ({
		page,
	}) => {
		await mount(
			page,
			`<main id="around" tabindex="-1"><div id="host"></div></main>`,
		);
		await page.evaluate(
			([markup, mode]) => {
				const host = document.getElementById("host") as HTMLElement;
				window.__root = host.attachShadow({ mode });
				window.__root.innerHTML = markup;
			},
			[
				popover().replace("<u-listbox", `<p id="text">Pick some</p><u-listbox`),
				mode,
			] as const,
		);
		const read = () =>
			page.evaluate(() => ({
				open: !!window.__root.querySelector(":popover-open"),
				focus: document.activeElement?.id,
				inside: window.__root.activeElement?.id ?? null, // What has focus inside the root
				active: window.__root.querySelectorAll("[data-activedescendant]")
					.length,
			}));

		await page.evaluate(() => {
			window.__toggled = false;
			window.__root
				.getElementById("list-popover")
				?.addEventListener("toggle", () => (window.__toggled = true));
			window.__root.getElementById("list-button")?.focus();
		});
		await page.keyboard.press("ArrowDown");
		await page.waitForFunction(() => window.__toggled); // The toggle event moves focus to the input again, and can arrive after a press when the browser is busy
		await expect.poll(read).toEqual({
			open: true,
			focus: "host", // The root has focus, as seen from the document
			inside: "list-input",
			active: 1,
		});
		const box = await page.evaluate(() => {
			const { x, y, height } = (
				window.__root.getElementById("text") as HTMLElement
			).getBoundingClientRect();
			return { x: x + 2, y: y + height / 2 };
		});
		await page.mouse.click(box.x, box.y); // A press on the text in the popover moves focus to the <main> around
		await settled(page);
		await expect.poll(read).toEqual({
			open: true,
			focus: "around",
			inside: null,
			active: 0,
		}); // Like in a document: kept open, with no active option as focus is outside the controls and options
	});

	// <u-listbox> is not focusable with a control, as Tab from a focused shadow host with tabindex="-1" in a popover goes back to the start of the popover in Chromium and WebKit
	test("moves Tab on after text between the options is selected, inside a closed shadow root", async ({
		page,
	}) => {
		await mount(page, `<div id="host"></div>`);
		await page.evaluate(
			([markup, mode]) => {
				const host = document.getElementById("host") as HTMLElement;
				window.__root = host.attachShadow({ mode });
				window.__root.innerHTML = markup;
			},
			[popover(group("Nordic", COUNTRIES)), mode] as const,
		);
		const read = () =>
			page.evaluate(() => ({
				open: !!window.__root.querySelector(":popover-open"),
				focus: window.__root.activeElement?.id,
			}));

		await page.evaluate(() =>
			window.__root.getElementById("list-button")?.focus(),
		);
		await page.keyboard.press("ArrowDown");
		await expect.poll(read).toMatchObject({ open: true, focus: "list-input" });

		const box = await page.evaluate(() => {
			const { x, y, width } = (
				window.__root.querySelector("strong") as HTMLElement
			).getBoundingClientRect();
			return { x, y: y + 5, width };
		});
		await page.mouse.move(box.x + 1, box.y);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width - 1, box.y); // Selects the text of the group heading, which is no option
		await page.mouse.up();
		await settled(page);
		await expect.poll(read).toMatchObject({ open: true }); // Focus is on the input or the page, as Chromium varies, but never on <u-listbox>
		expect((await read()).focus).not.toBe("list");
		await page.keyboard.press("Tab");
		await expect.poll(read).toMatchObject({ open: false, focus: "list-after" });
	});

	test("keeps its input set up and its active option when only the listbox is replaced by one with the same id", async ({
		page,
	}) => {
		await mount(
			page,
			`<input type="text" id="list-input" aria-controls="list" aria-label="Filter">
			<u-listbox id="list"><ul>${COUNTRIES}</ul></u-listbox>`,
		);
		await page.locator(INPUT).focus();
		await page.keyboard.press("ArrowDown");
		await page.evaluate(() => {
			const old = document.getElementById("list") as HTMLElement;
			old.before(old.cloneNode(true)); // The new one connects before the old one disconnects
			old.remove();
		});
		const input = page.locator(INPUT);
		await expect(input).toHaveAttribute("role", "combobox");
		await expect(input).toHaveAttribute("aria-expanded", "true");
		await expect(input).toHaveAttribute("aria-autocomplete", "list");
		await page.keyboard.press("ArrowDown");
		await settled(page);
		await expect(input).toHaveAttribute("aria-activedescendant", /.+/);
		await expect(page.locator("[data-activedescendant]")).toHaveCount(1);
	});

	test("keeps its controls set up when replaced by markup with the same ids", async ({
		page,
	}) => {
		const outside = `<input type="text" id="list-input" aria-controls="list" aria-label="Filter">
			<u-listbox popover id="list"><ul>${COUNTRIES}</ul></u-listbox>`;
		const expectControl = async (selector: string) => {
			const control = page.locator(selector);
			await expect(control).toHaveAttribute("role", "combobox");
			await expect(control).toHaveAttribute("aria-expanded", "false");
			await expect(control).toHaveAttribute("aria-controls", "list");
		};

		for (const html of [popover(), outside]) {
			await mount(page, html);
			await mount(page, html); // Chromium and WebKit connect the new listbox before disconnecting the old one
			await expectControl(html === outside ? INPUT : BUTTON);
		}
		await expect(page.locator(INPUT)).toHaveAttribute("autocomplete", "off");
		await expect(page.locator(INPUT)).not.toHaveAttribute("enterkeyhint"); // Outside the popover, where Enter submits
	});

	test("is named by --sr-label, and not by the label or what is selected in its button", async ({
		page,
	}) => {
		await mount(
			page,
			`<main>
				<label for="list-button">Choose country</label>
				<button type="button" id="list-button" popovertarget="list" aria-controls="list"><u-listboxcontent>None selected</u-listboxcontent></button>
				<u-listbox popover id="list"><ul>${li("Norway", "checked", "radio")}${li("Sweden", "", "radio")}</ul></u-listbox>
			</main>`,
		);
		await expect(page.locator(BUTTON)).toHaveAttribute("role", "combobox");
		await expect(page.locator(BUTTON)).toHaveAccessibleName("Choose country");
		await expect(page.locator(LIST)).toHaveAttribute("aria-label", "options");
		await expectNoAxeViolations(page, "main");
		await page.locator(BUTTON).click();
		await expectState(page, { open: true, ...at("Norway") });
		await expectNoAxeViolations(page, "main");
	});

	test("removes what it wrote on its controls when disconnected, and writes it again when connected", async ({
		page,
	}) => {
		await mount(
			page,
			`<input type="text" id="list-input" aria-controls="list" aria-label="Filter" enterkeyhint="search">
			<u-listbox popover id="list"><ul>${COUNTRIES}</ul></u-listbox>`,
		);
		const input = page.locator(INPUT);
		const written = [
			"role",
			"aria-expanded",
			"autocomplete",
			"aria-autocomplete",
		];

		await enter(page, OUTSIDE_INPUT);
		await page.keyboard.press("ArrowDown");
		await expectState(page, at("Norway"));
		for (const name of written) await expect(input).toHaveAttribute(name);
		await expect(input).toHaveAttribute("enterkeyhint", "search"); // The consumer's, as Enter submits from an input outside the popover

		await page.keyboard.press("Escape"); // Back to the input first, as an option is active
		await page.keyboard.press("Escape");
		await expectState(page, { open: false, focus: "input", ...NONE });
		await expect(input).toHaveAttribute("aria-expanded", "false");
		await page.locator(LISTBOX).evaluate((el: UHTMLListboxElement) => {
			window.__listbox = el;
			el.remove();
		});
		for (const name of written) await expect(input).not.toHaveAttribute(name);
		await expect(input).toHaveAttribute("enterkeyhint", "search");
		await expect(input).toHaveAttribute("aria-controls", "list"); // The consumer's, linking it again when connected
		expect(
			await page.evaluate(
				() =>
					window.__listbox.querySelectorAll("[data-activedescendant]").length,
			),
		).toBe(0);

		await page.evaluate(() => document.body.append(window.__listbox));
		await expect(input).toHaveAttribute("role", "combobox");
		await page.keyboard.press("ArrowDown"); // Focus is still in the input
		await expectState(page, { open: true, ...at("Norway") });
	});

	test("is closed when connected again after being removed while open", async ({
		page,
	}) => {
		await mount(page, popover());
		await enter(page, POPOVER_INPUT);
		await page.locator(POPOVER_DIV).evaluate((el: HTMLElement) => {
			const { parentElement, nextSibling } = el;
			el.remove(); // The browser closes a popover that is removed
			parentElement?.insertBefore(el, nextSibling);
		});
		await expectState(page, { open: false, ...NONE });
		await page.locator(BUTTON).focus();
		await page.keyboard.press("ArrowDown");
		await expectState(page, { open: true, ...at("Norway") });
	});

	for (const attrs of ["", "data-nofilter"])
		test(`hides a <li> that is not an option, also when the consumer shows it${attrs ? ", and with data-nofilter" : ""}`, async ({
			page,
		}) => {
			await mount(
				page,
				popover(`${COUNTRIES}<li id="text">Loading</li>`, attrs),
			);
			const text = page.locator("#text");

			await enter(page, POPOVER_INPUT);
			await expect(text).toHaveAttribute("hidden", "");
			await text.evaluate((el: HTMLElement) => {
				el.hidden = false;
			});
			await settled(page);
			await expect(text).toHaveAttribute("hidden", ""); // Written again
			await expectState(page, { shown: ["Norway", "Sweden", "Poland"] });
		});

	test("leaves hidden on the <li> of an option to the consumer with data-nofilter, and nothing else hides it", async ({
		page,
	}) => {
		const options = `${li("Norway")}<li id="sweden" hidden><label><input type="checkbox" name="list" value="Sweden">Sweden</label></li>${li("Poland")}`;
		await mount(page, popover(options, "data-nofilter"));
		const sweden = page.locator("#sweden");

		await enter(page, POPOVER_INPUT);
		await expectState(page, { shown: ["Norway", "Poland"] }); // As rendered
		await sweden.evaluate((el: HTMLElement) => {
			el.hidden = false;
		});
		await expectState(page, { shown: ["Norway", "Sweden", "Poland"] });
		await page.keyboard.press("x"); // In none of the options
		await expectState(page, {
			value: "x",
			shown: ["Norway", "Sweden", "Poland"],
		});
		await page
			.locator(`${LIST} label`)
			.first()
			.evaluate((el: HTMLElement) => {
				el.hidden = true; // Misuse, and left to the consumer
			});
		await option(page, "Poland")
			.locator("input")
			.evaluate((el: HTMLInputElement) => {
				el.disabled = true; // Left to the consumer with data-nofilter, like hidden on the <label>
			});
		await settled(page);
		await expectState(page, { shown: ["Norway", "Sweden", "Poland"] });
		await sweden.evaluate((el: HTMLElement) => {
			el.hidden = true;
		});
		await expectState(page, { shown: ["Norway", "Poland"] });
	});

	test("hides an option with a disabled input, and shows it again when enabled", async ({
		page,
	}) => {
		await mount(page, popover(`${li("Norway", "disabled")}${li("Sweden")}`));
		await enter(page, POPOVER_INPUT);
		await expectState(page, { shown: ["Sweden"] });
		await page.keyboard.press("ArrowDown");
		await expectState(page, at("Sweden")); // Never reached
		await option(page, "Sweden")
			.locator("input")
			.evaluate((el: HTMLInputElement) => {
				el.disabled = true; // Hides the active option, which then is no longer active
			});
		await expectState(page, { open: true, shown: [], ...NONE });
		await page
			.locator(`${LIST} input`)
			.first()
			.evaluate((el: HTMLInputElement) => {
				el.disabled = false;
			});
		await expectState(page, { shown: ["Norway"] });
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("Enter");
		await expectState(page, { checked: ["Norway"], ...at("Norway") });
	});

	test("has no active option when the consumer hides the <li> of the active link with data-nofilter", async ({
		page,
	}) => {
		const links = `<li><a href="#norway">Norway</a></li><li><a href="#sweden">Sweden</a></li>`;
		await mount(page, popover(links, "data-nofilter"));
		await enter(page, POPOVER_INPUT);
		await page.keyboard.press("ArrowDown");
		await expectState(page, at("Norway"));
		await page
			.locator(`${LIST} li`)
			.first()
			.evaluate((el: HTMLElement) => {
				el.hidden = true; // On the <li>, while the link is what is active
			});
		await expectState(page, { shown: ["Sweden"], ...NONE });
	});

	test("has no active option when the options are replaced by new elements with the same ids, until a key moves to one", async ({
		page,
	}) => {
		const options = `<li id="norway"><label><input type="checkbox" name="list" value="Norway">Norway</label></li><li id="sweden"><label><input type="checkbox" name="list" value="Sweden">Sweden</label></li>`;
		await mount(page, popover(options));
		await enter(page, POPOVER_INPUT);
		await page.keyboard.press("ArrowDown");
		await expectState(page, at("Norway"));
		await page.locator(`${LIST} ul`).evaluate((el, options) => {
			el.innerHTML = options; // As a framework rendering again, so the new <li> has the id the input points to, but is not marked active
		}, options);
		await expectState(page, NONE);
		await page.keyboard.press("ArrowDown");
		await expectState(page, at("Norway"));
	});

	test("hides a group without options, also when the consumer removes them", async ({
		page,
	}) => {
		await mount(
			page,
			`<u-listbox id="list" data-nofilter><ul>
				${li("Norway")}
				<li id="group"><strong>Central Europe</strong><ul>${li("Poland")}</ul></li>
				<li id="empty"><strong>Nordic</strong><ul></ul></li>
			</ul></u-listbox>`,
		);
		const group = page.locator("#group");
		const options = (html: string) =>
			group.locator("ul").evaluate((el, html) => {
				el.innerHTML = html;
			}, html);

		await expect(group).toBeVisible();
		await expect(page.locator("#empty")).toBeHidden(); // Rendered without options
		await options(""); // As the consumer filtering with data-nofilter
		await expect(group).toBeHidden();
		await expect(group.locator("strong")).toBeHidden(); // Along with its title
		await options(li("Poland"));
		await expect(group).toBeVisible();
		await expectState(page, { shown: ["Norway", "Poland"] });
	});

	test("sets up its input when the options are rendered after it is connected, without focus", async ({
		page,
	}) => {
		await mount(
			page,
			`<input type="text" id="list-input" aria-controls="list" aria-label="Filter"><u-listbox id="list"></u-listbox>`,
		); // Like the parser and Angular, which connect an element before its children
		await page.locator(LISTBOX).evaluate((el, markup) => {
			el.innerHTML = markup;
		}, `<ul>${COUNTRIES}</ul>`);
		const input = page.locator(INPUT);

		await expect(input).toHaveAttribute("role", "combobox");
		await expect(input).toHaveAttribute("aria-controls", "list");
		await expect(input).toHaveAttribute("aria-expanded", "true");
		await expect(input).toHaveAttribute("autocomplete", "off");
	});

	test("shows the listbox when options are rendered while the input has focus", async ({
		page,
	}) => {
		await mount(
			page,
			`<input type="text" id="list-input" aria-controls="list" aria-label="Filter"><u-listbox id="list" data-nofilter></u-listbox>`,
		);
		const input = page.locator(INPUT);
		await input.focus();
		await page.keyboard.type("n");
		await expect(page.locator(LIST)).toBeHidden();
		await expect(input).toHaveAttribute("aria-expanded", "false");

		await page.locator(LISTBOX).evaluate((el, markup) => {
			el.insertAdjacentHTML("beforeend", markup); // Like the consumer does with results from an API
		}, `<ul>${COUNTRIES}</ul>`);
		await expectState(page, { focus: "input", ...NONE }); // An input has no active option until an arrow
		await expect(page.locator(LIST)).toBeVisible();
		await expect(input).toHaveAttribute("aria-expanded", "true");
	});

	test("hides itself while it has no options, and shows the <output> pointing to it instead", async ({
		page,
	}) => {
		await mount(
			page,
			`<main>
				<input type="text" id="list-input" aria-controls="list" aria-label="Filter">
				<u-listbox id="list" data-nofilter><ul></ul></u-listbox>
				<output for="list">Type to search</output>
			</main>`,
		);
		const input = page.locator(INPUT);
		const list = page.locator(LIST);
		const output = page.locator("output");
		const write = (markup: string) =>
			list.locator("ul").evaluate((el, markup) => {
				el.innerHTML = markup;
			}, markup);

		await expect(list).toHaveAttribute("hidden", ""); // Also before it has had options
		await expect(output).toBeVisible();
		await input.focus();

		await write(COUNTRIES);
		await expectState(page, { shown: ["Norway", "Sweden", "Poland"] });
		await expect(list).not.toHaveAttribute("hidden");
		await expect(list).toHaveAttribute("role", "listbox");
		await expect(output).toBeHidden();

		await write(""); // Like the consumer does while loading
		await expect(list).toHaveAttribute("hidden", "");
		await expect(output).toBeVisible();
		await expectNoAxeViolations(page, "main");

		await write(COUNTRIES);
		await expect(list).not.toHaveAttribute("hidden");
	});

	test("moves to the items from an empty email input with ArrowLeft, and not with Backspace", async ({
		page,
	}) => {
		await mount(
			page,
			`<u-listboxcontent id="content"></u-listboxcontent>
			<input type="email" id="list-input" aria-controls="list" aria-label="Filter">
			<u-listbox id="list"><ul>${li("Norway", "checked")}${li("Sweden", "checked")}</ul></u-listbox>`,
		);
		await page.locator(INPUT).focus();
		await page.keyboard.type("a");
		await page.keyboard.press("ArrowLeft"); // Moves in the text, as the input is not empty. An email input has no caret to read
		await settled(page);
		expect(await focused(page)).toBe("list-input");
		await page.keyboard.press("Delete"); // Removes the text, from the caret before it
		await expect(page.locator(INPUT)).toHaveValue("");
		await page.keyboard.press("Backspace"); // Does nothing, as no item is active
		await settled(page);
		expect(await focused(page)).toBe("list-input");
		await expect(page.locator("#content [role='option']")).toHaveCount(2);
		await page.keyboard.press("ArrowLeft");
		await expect.poll(() => focused(page)).toBe("Sweden"); // The last item, while focus stays in the input
		await expect(page.locator(INPUT)).toBeFocused();
	});

	test.describe("clear on close", () => {
		const options = `${li("Norway", "checked")}${li("Sweden")}${li("Poland")}`;
		const inside = `<form><main>
			<button type="button" id="list-button" popovertarget="list-popover" aria-controls="list" aria-label="Country">Choose</button>
			<div id="list-popover" popover>
				<input type="text" id="list-input" aria-controls="list" aria-label="Filter"><button type="reset" id="list-reset">Reset</button>
				<u-listbox id="list"><ul>${options}</ul></u-listbox>
			</div>
			<input id="list-after" aria-label="After">
		</main></form>`;

		test('leaves a <button type="reset"> after the input to reset the form', async ({
			page,
		}) => {
			await mount(page, inside);
			await enter(page, POPOVER_INPUT);
			await page.keyboard.type("s");
			await option(page, "Sweden").click(); // Checks Sweden
			await page.locator("#list-reset").click();
			await expectState(page, { value: "", checked: ["Norway"] }); // Back to what the form started with
		});
	});

	test.describe("u-listboxcontent", () => {
		const focus = focused;
		const ITEMS = "#content [role='option']";
		const THREE = `${li("Norway", "checked")}${li("Sweden", "checked")}${li("Poland", "checked")}`;
		const content = (options = THREE, attrs = "") =>
			`<main><u-listboxcontent id="content"></u-listboxcontent>
			<input type="text" id="list-input" aria-controls="list" aria-label="Filter">
			<u-listbox id="list" ${attrs}><ul>${options}</ul></u-listbox></main>`;
		const check = (page: Page, index: number, checked: boolean) =>
			page.evaluate(
				([index, checked]) => {
					const inputs =
						document.querySelectorAll<HTMLInputElement>("#list li input");
					inputs[index].checked = checked;
				},
				[index, checked] as const,
			);
		// Where the text of an item starts, away from its remove symbol at the end
		const point = async (page: Page, index: number) => {
			const box = await page.locator(ITEMS).nth(index).boundingBox();
			if (!box) throw new Error("The item is not rendered");
			return [box.x + 4, box.y + box.height / 2] as const;
		};
		// A click on the text of an item
		const press = async (page: Page, index: number) =>
			page.mouse.click(...(await point(page, index)));
		// Makes an item active by a press on it, without the click that removes it, as items never get focus. -1 is the last item
		const activate = (page: Page, index: number) =>
			page.locator(ITEMS).nth(index).dispatchEvent("mousedown");
		// Every text set to announce, without the quotes of the CSS string, as Safari writes them as double quotes.
		// Read where it is set, on the slots in the shadow root, and checked against what renders it: the ::before of the item becoming active,
		// inherited from its slot
		// Every name set to announce a removal, as it is only set for a moment. Checked against the item the host points to when it is set
		const recordAnnounced = (page: Page) =>
			page.evaluate(() => {
				const content = document.getElementById("content") as HTMLElement;
				window.__announced = [];
				new MutationObserver((records) => {
					for (const target of new Set(records.map((r) => r.target))) {
						const item = target as Element; // Once per batch, as a removal coming first restores the label before the next is set
						const label = item.getAttribute("aria-label");
						if (!label || item === content) continue; // Restored, or the name of the element itself
						const host = document.activeElement as Element;
						const active =
							host.getAttribute("aria-activedescendant") === item.id;
						window.__announced.push(active ? label : `Not active: ${label}`);
					}
				}).observe(content, { attributeFilter: ["aria-label"], subtree: true }); // A microtask after the item became active
			});
		const announced = (page: Page) => page.evaluate(() => window.__announced);
		// Every name written on a host, as the removal of the last item is announced there, and only for a moment
		const recordLabels = (page: Page, host: string) =>
			page.locator(host).evaluate((el) => {
				window.__labels = [];
				new MutationObserver(() =>
					window.__labels.push(el.getAttribute("aria-label")),
				).observe(el, { attributeFilter: ["aria-label"] });
			});
		const labels = (page: Page) => page.evaluate(() => window.__labels);
		const announcing = (page: Page) =>
			page
				.locator("#content > *")
				.evaluateAll((els) =>
					els.flatMap((el) => el.getAttribute("aria-label") || []),
				);

		test.describe("items", () => {
			test.beforeEach(async ({ page }) => {
				await mount(page, content());
				await expect(page.locator(ITEMS)).toHaveCount(3);
			});

			test("is named by --sr-label, unless the consumer has named it", async ({
				page,
			}) => {
				const el = page.locator("#content");
				const named = (attrs: string, style = "") =>
					content().replace(
						'<u-listboxcontent id="content">',
						`${style}<span id="name">Countries</span><u-listboxcontent id="content" ${attrs}>`,
					);
				const names: [string, string | null][] = [
					[
						named("", '<style>:root { --sr-label: "Valgte" }</style>'),
						"Valgte",
					], // Translated
					[named('aria-label="Mine"'), "Mine"], // Named by the consumer
					[named('aria-labelledby="name"'), null], // Already named by aria-labelledby
					[named('aria-label=" "'), "selected"], // An empty name is no name
				];
				for (const [html, name] of names) {
					await mount(page, html);
					await expect(page.locator(ITEMS)).toHaveCount(3);
					if (name !== null)
						await expect(el).toHaveAttribute("aria-label", name);
					else {
						await expect(el).not.toHaveAttribute("aria-label");
						await expect(el).toHaveAccessibleName("Countries");
					}
				}
			});

			test("is a horizontal listbox named by --sr-label, and hidden without items", async ({
				page,
			}) => {
				const el = page.locator("#content");
				await expect(el).toHaveAttribute("role", "listbox");
				await expect(el).toHaveAttribute("aria-orientation", "horizontal");
				await expect(el).toHaveAttribute("aria-label", "selected");
				await expect(el).not.toHaveAttribute("tabindex");
				await expect(el).not.toHaveAttribute("aria-readonly"); // Only with a selected radio
				await expectNoAxeViolations(page, "main", ["aria-allowed-role"]); // Axe does not allow <input> with list and role="combobox"
				for (const index of [0, 1, 2]) await check(page, index, false);
				await expect(el).toBeHidden();
				await expectNoAxeViolations(page, "main", ["aria-allowed-role"]);
			});

			test("copies the content of an option, without its input, ids or a disabled option", async ({
				page,
			}) => {
				await mount(
					page,
					content(
						`${li("Norway", "checked disabled")}<li><label><input type="checkbox" value="se" checked>
							<img id="flag" alt="" src="data:,"> <span id="name">Sweden</span>
						</label></li>`,
					),
				);
				const item = page.locator(ITEMS);
				await expect(item).toHaveCount(1); // A disabled option is not selected
				await expect(item).toHaveAttribute("value", "se");
				await expect(item).toHaveAttribute("slot", "dynamic");
				expect(await item.evaluate((el) => el.innerHTML)).toBe(
					`<img alt="" src="data:,"> <span>Sweden</span>`, // Trimmed, and without ids
				);
				await expect(page.locator("#flag")).toHaveCount(1); // Still on the option
			});

			test("makes the previous item active, else the next item, else releases the trigger, when the active item is removed", async ({
				page,
			}) => {
				await recordAnnounced(page);
				await recordLabels(page, INPUT);
				await activate(page, -1);
				const spoken = await recordSpoken(page);
				await page.keyboard.press("Backspace"); // Removes Poland
				await expect(page.locator(ITEMS)).toHaveCount(2);
				await expect.poll(() => focus(page)).toBe("Sweden"); // The previous item
				await page.keyboard.press("ArrowLeft");
				await expect.poll(() => focus(page)).toBe("Norway");
				await page.keyboard.press("Backspace"); // Removes Norway
				await expect(page.locator(ITEMS)).toHaveCount(1);
				await expect.poll(() => focus(page)).toBe("Sweden"); // The first item, as none is before
				await page.keyboard.press("Backspace"); // Removes Sweden
				await expect(page.locator(ITEMS)).toHaveCount(0);
				await expect.poll(() => focus(page)).toBe("list-input"); // The trigger, as no items are left
				await expectState(page, NONE); // Starts over with its own options, where an input has none active
				await expect(page.locator("#content")).toBeHidden();
				expect(await announced(page)).toEqual([
					"Removed Poland, Sweden, Press to remove",
					"Removed Norway, Sweden, Press to remove",
				]); // Through the item becoming active
				await expect
					.poll(() => labels(page))
					.toEqual(["Removed Sweden, Filter", "Filter"]); // Through the name of the trigger, as no item is left to announce it, and restored after a moment
				expect(await spoken()).toEqual([]); // Not through the live region
				await expect.poll(() => announcing(page)).toEqual([]); // Cleared after a moment
			});

			test("leaves focus in the input when an option is picked again after its item was removed", async ({
				page,
			}) => {
				await mount(page, content(li("Norway", "checked"), "popover"));
				await activate(page, 0);
				await page.keyboard.press("Backspace"); // Removes Norway, the only item
				await expect.poll(() => focus(page)).toBe("list-input"); // Nothing active
				await page.keyboard.press("ArrowDown");
				await expectState(page, { open: true, ...at("Norway") });
				await page.keyboard.press("Enter"); // Picks Norway again
				await expect(page.locator(ITEMS)).toHaveCount(1);
				await settled(page);
				await expectState(page, { open: true, ...at("Norway") }); // Not the new item with the same value
			});

			test("announces the removed text escaped as a CSS string, translated by --sr-removed", async ({
				page,
			}) => {
				const text = `It's a\n "test" \\ ok`;
				await mount(
					page,
					`<style>:root { --sr-removed: "Fjernet" }</style>${content(
						`${li("Norway", "checked")}<li><label><input type="checkbox" value="x" checked>${text}</label></li>`,
					)}`,
				);
				await recordAnnounced(page);
				await activate(page, -1);
				await page.keyboard.press("Backspace");
				await expect.poll(() => focus(page)).toBe("Norway");
				expect(await announced(page)).toEqual([
					`Fjernet It's a "test" \\ ok, Norway, Press to remove`, // One line, with the quote and backslash kept
				]);
			});

			test("has no active item once focus leaves, and does not announce an item removed then", async ({
				page,
			}) => {
				await activate(page, 1);
				expect(await focus(page)).toBe("Sweden");
				await page.evaluate(() =>
					document.body.append(
						Object.assign(document.createElement("input"), { id: "elsewhere" }),
					),
				);
				await page.locator("#elsewhere").focus(); // Not by blur(), as focus moving to nothing keeps the active item
				await expect(page.locator(INPUT)).not.toHaveAttribute(
					"aria-activedescendant",
				);
				await expect(
					page.locator(`${ITEMS}[data-activedescendant]`),
				).toHaveCount(0);
				await page.locator(INPUT).focus();
				await check(page, 1, false);
				await expect(page.locator(ITEMS)).toHaveCount(2);
				await settled(page);
				expect(await focus(page)).toBe("list-input");
				expect(await announcing(page)).toEqual([]);
			});

			test("marks only the item, and not the option that was active, when an item is pressed or gets focus", async ({
				page,
			}) => {
				const marked = () =>
					page.evaluate(() =>
						Array.from(
							document.querySelectorAll("[data-activedescendant]"),
							(el) => `${el.nodeName}:${el.textContent?.trim()}`,
						),
					);
				await page.locator(INPUT).focus();
				await page.keyboard.press("ArrowDown");
				await expectState(page, at("Norway"));
				await activate(page, 0);
				expect(await focus(page)).toBe("Norway");
				expect(await marked()).toEqual(["DATA:Norway"]);

				await page.keyboard.press("ArrowRight"); // Moves to Sweden
				await page.keyboard.press("ArrowRight");
				await page.keyboard.press("ArrowRight"); // Releases from the last item
				await expectState(page, NONE); // The input
				expect(await marked()).toEqual([]);
				await page.keyboard.press("ArrowDown");
				expect(await marked()).toEqual(["LI:Norway"]);
				await page.locator(ITEMS).nth(1).focus(); // As by a screen reader
				await settled(page);
				expect(await marked()).toEqual(["DATA:Sweden"]);
			});

			test("takes the place of the active option, until released or typed over", async ({
				page,
			}) => {
				await mount(page, content(THREE, "popover"));
				await page.locator(INPUT).focus();
				await page.keyboard.press("ArrowDown");
				await expectState(page, { open: true, ...at("Norway") });
				await page.keyboard.press("ArrowLeft");
				await expectState(page, { active: [], pointers: ["Poland"] }); // No option is active, and <u-listbox> points to the item too
				await expect(
					page.locator(`${ITEMS}[data-activedescendant]`),
				).toHaveText("Poland");
				await page.keyboard.press("ArrowRight"); // Releases from the last item
				await expectState(page, { open: true, ...NONE }); // Back in the input
				await expect(
					page.locator(`${ITEMS}[data-activedescendant]`),
				).toHaveCount(0);
				await page.keyboard.press("ArrowLeft");
				await page.keyboard.press("s"); // Typed in the input, and filters
				await expectState(page, { value: "s", shown: ["Sweden"], ...NONE });
				await expect(
					page.locator(`${ITEMS}[data-activedescendant]`),
				).toHaveCount(0);
			});

			test("removes the active item with Space in the input, where it is otherwise text", async ({
				page,
			}) => {
				await page.locator(INPUT).focus();
				await page.keyboard.press("ArrowLeft");
				await page.keyboard.press(" "); // Removes Poland
				await expect(page.locator(ITEMS)).toHaveText(["Norway", "Sweden"]);
				await expect.poll(() => focus(page)).toBe("Sweden"); // The previous item
				await expect(page.locator(INPUT)).toHaveValue("");
				await page.keyboard.press("ArrowRight"); // Releases from the last item
				expect(await focus(page)).toBe("list-input");
				await page.keyboard.press(" ");
				await expect(page.locator(INPUT)).toHaveValue(" ");
				await expect(page.locator(ITEMS)).toHaveCount(2);
			});

			test("moves between items with ArrowLeft and ArrowRight, and back to the trigger", async ({
				page,
			}) => {
				await page.locator(INPUT).focus();
				await page.keyboard.press("ArrowLeft");
				expect(await focus(page)).toBe("Poland"); // The last item
				await page.keyboard.press("ArrowLeft");
				expect(await focus(page)).toBe("Sweden");
				await page.keyboard.press("ArrowLeft");
				expect(await focus(page)).toBe("Norway");
				await page.keyboard.press("ArrowLeft");
				expect(await focus(page)).toBe("Norway"); // Stays on the first
				await page.keyboard.press("ArrowRight");
				expect(await focus(page)).toBe("Sweden");
				await page.keyboard.press("ArrowRight");
				expect(await focus(page)).toBe("Poland");
				await page.keyboard.press("ArrowRight");
				expect(await focus(page)).toBe("list-input"); // What ArrowLeft led from
				await expect(page.locator(ITEMS)).toHaveCount(3);
			});

			for (const key of ["Home", "End"]) {
				test(`releases the trigger with ${key}, as any other key, and not to the first or the last item`, async ({
					page,
				}) => {
					await activate(page, 1);
					expect(await focus(page)).toBe("Sweden");
					await page.keyboard.press(key);
					await expect.poll(() => focus(page)).toBe("list-input");
					await expect(page.locator(ITEMS)).toHaveCount(3);
				});
			}

			for (const [how, attrs] of [
				["dir", 'dir="rtl"'],
				["CSS", 'style="direction: rtl"'],
			])
				test(`swaps ArrowLeft and ArrowRight in right-to-left text, by ${how}`, async ({
					page,
				}) => {
					await mount(page, `<div ${attrs}>${content()}</div>`);
					await expect(page.locator(ITEMS)).toHaveCount(3);
					const input = page.locator(INPUT);
					const caret = (at?: number) =>
						input.evaluate((el: HTMLInputElement, at) => {
							if (at !== undefined) el.setSelectionRange(at, at);
							return el.selectionStart;
						}, at);

					await input.fill("אבג");
					await caret(0); // At the start of the text, which is to the right
					await page.keyboard.press("ArrowLeft"); // Into the text, and not to the items
					expect(await focus(page)).toBe("list-input");
					expect(await caret()).toBe(1);
					await caret(0);
					await page.keyboard.press("ArrowRight"); // Towards the items
					expect(await focus(page)).toBe("Poland"); // The last item
					await page.keyboard.press("ArrowRight");
					expect(await focus(page)).toBe("Sweden");
					await page.keyboard.press("ArrowLeft");
					expect(await focus(page)).toBe("Poland");
					await page.keyboard.press("ArrowLeft"); // Releases from the last item
					expect(await focus(page)).toBe("list-input");
					expect(await caret()).toBe(0); // The key is not also moving the caret
				});

			test("makes no item a tab stop, as the trigger leads to them", async ({
				page,
			}) => {
				expect(
					await page
						.locator(ITEMS)
						.evaluateAll((els) => els.map((el) => el.getAttribute("tabindex"))),
				).toEqual(["-1", "-1", "-1"]);
			});

			for (const [key, text] of [
				["ArrowDown", "Norway"],
				["ArrowUp", "Poland"],
			]) {
				test(`releases the trigger with ${key}, which opens with it`, async ({
					page,
				}) => {
					await mount(page, content(THREE, "popover"));
					await activate(page, 0);
					await page.keyboard.press(key);
					await expectState(page, {
						open: true,
						...at(text), // The first or the last option
					});
					await expect(page.locator(ITEMS)).toHaveCount(3);
				});
			}

			test("passes a character on to the trigger, which opens with it", async ({
				page,
			}) => {
				await mount(page, content(THREE, "popover"));
				await activate(page, 0);
				await page.keyboard.press("s");
				await expectState(page, { open: true, focus: "input", value: "s" });
				await expect(page.locator(ITEMS)).toHaveCount(3);
			});

			for (const key of ["Enter", "Backspace", "Delete"]) {
				test(`removes an item with ${key}, once while held, without submitting`, async ({
					page,
				}) => {
					await mount(page, `<form>${content()}</form>`);
					await page.evaluate(() =>
						document.addEventListener("submit", (event) => {
							event.preventDefault();
							document.body.dataset.submitted = "";
						}),
					);
					await activate(page, 1);
					await page.keyboard.press(key);
					await expect(page.locator(ITEMS)).toHaveText(["Norway", "Poland"]);
					await expect.poll(() => focus(page)).toBe("Norway");
					await page.evaluate(
						(key) =>
							document.activeElement?.dispatchEvent(
								new KeyboardEvent("keydown", {
									key,
									repeat: true,
									bubbles: true,
								}),
							),
						key,
					); // Held down, as Playwright can not hold a key in every browser
					await settled(page);
					await expect(page.locator(ITEMS)).toHaveText(["Norway", "Poland"]);
					await expect(page.locator("body")).not.toHaveAttribute(
						"data-submitted",
					);
				});
			}

			test("leaves keys with a modifier alone, and releases on Escape", async ({
				page,
			}) => {
				await activate(page, 0);
				await page.keyboard.press("Meta+Backspace");
				await page.keyboard.press("Control+ArrowRight");
				await settled(page);
				expect(await focus(page)).toBe("Norway");
				await expect(page.locator(ITEMS)).toHaveCount(3);
				await page.keyboard.press("Escape");
				expect(await focus(page)).toBe("list-input");
				await expect(page.locator(ITEMS)).toHaveCount(3);
			});

			test("makes the item pressed active, and removes it on the click, anywhere on the item", async ({
				page,
			}) => {
				const change = page.evaluate(
					() =>
						new Promise((resolve) =>
							document.addEventListener("change", (event) =>
								resolve((event.target as HTMLInputElement).value),
							),
						),
				);
				await page.mouse.move(...(await point(page, 1))); // On its text, and not on the remove symbol
				await page.mouse.down();
				expect(await focus(page)).toBe("Sweden");
				await expect(page.locator(INPUT)).toBeFocused(); // The trigger keeps focus
				await expect(page.locator(ITEMS)).toHaveCount(3);
				await page.mouse.up();
				await expect(page.locator(ITEMS)).toHaveText(["Norway", "Poland"]);
				expect(await change).toBe("Sweden"); // A click on the checkbox
				await expect.poll(() => focus(page)).toBe("Norway");
			});

			test.describe("by touch", () => {
				test.use({ hasTouch: true });

				test("removes an item by a tap, without moving focus to the trigger", async ({
					page,
				}) => {
					await page.touchscreen.tap(...(await point(page, 1)));
					await expect(page.locator(ITEMS)).toHaveText(["Norway", "Poland"]);
					await settled(page);
					await expect(page.locator(INPUT)).not.toBeFocused(); // Focus on the input would open the virtual keyboard
				});
			});

			test("keeps an item when the consumer prevents the click on its checkbox", async ({
				page,
			}) => {
				await page
					.locator(LISTBOX)
					.evaluate((el) =>
						el.addEventListener("click", (event) => event.preventDefault()),
					);
				await activate(page, -1);
				await page.keyboard.press("Backspace");
				await settled(page);
				await expect(page.locator(ITEMS)).toHaveCount(3);
				expect(await focus(page)).toBe("Poland");
			});

			test("keeps the items that are still selected", async ({ page }) => {
				const kept = await page.evaluate(async () => {
					const before = [...document.querySelectorAll("#content data")];
					const inputs =
						document.querySelectorAll<HTMLInputElement>("#list input");
					inputs[1].checked = false;
					await new Promise((resolve) => setTimeout(resolve, 100));
					const after = [...document.querySelectorAll("#content data")];
					return after.map((el) => before.includes(el));
				});
				expect(kept).toEqual([true, true]); // The same elements, so focus is kept
			});

			test("keeps the items and the active item when the options are replaced by equal elements", async ({
				page,
			}) => {
				await activate(page, 1);
				const kept = await page.evaluate(async () => {
					const before = [...document.querySelectorAll("#content data")];
					const ul = document.querySelector("#list ul") as HTMLElement;
					ul.innerHTML = ul.innerHTML.replace(/<input/g, "<input checked"); // checked is not in innerHTML when set by the property
					await new Promise((resolve) => setTimeout(resolve, 100));
					const after = [...document.querySelectorAll("#content data")];
					return after.map((el) => before.includes(el));
				});
				expect(kept).toEqual([true, true, true]);
				expect(await focus(page)).toBe("Sweden");
			});

			test("keeps an item, and keeps it active, when the text of its option changes", async ({
				page,
			}) => {
				await activate(page, 0);
				const kept = await page.evaluate(async () => {
					const before = document.querySelector("#content data");
					const label = document.querySelector("#list label") as HTMLElement;
					(label.lastChild as Text).data = "Norge";
					await new Promise((resolve) => setTimeout(resolve, 100));
					return document.querySelector("#content data") === before;
				});
				expect(kept).toBe(true); // The same element, with the content of the option
				await expect(page.locator(ITEMS).first()).toHaveText("Norge");
				await expect.poll(() => focus(page)).toBe("Norge");
				expect(await announcing(page)).toEqual([]); // Not announced as removed
			});

			test("removes the item of an option without a value attribute", async ({
				page,
			}) => {
				await mount(
					page,
					content(
						`<li><label><input type="checkbox" checked>Norway</label></li><li><label><input type="checkbox" checked>Sweden</label></li>`,
					),
				);
				await expect(page.locator(ITEMS)).toHaveCount(2);
				await page.locator(ITEMS).last().focus();
				await page.keyboard.press("Backspace");
				await expect(page.locator(ITEMS)).toHaveText(["Norway"]);
				await expect(page.locator("#list input").last()).not.toBeChecked();
			});

			test("follows a reset of the form", async ({ page }) => {
				await mount(
					page,
					`<form>${content()}<button type="reset" id="reset">Reset</button></form>`,
				);
				await check(page, 0, false);
				await expect(page.locator(ITEMS)).toHaveCount(2);
				await page.locator("#reset").click();
				await expect(page.locator(ITEMS)).toHaveText([
					"Sweden",
					"Poland",
					"Norway", // Last, as the items still selected are kept, and a new item is added after them
				]);
			});

			test("works again when connected again", async ({ page }) => {
				await page.locator("#content").evaluate((el) => {
					const { parentElement, nextSibling } = el;
					el.remove();
					parentElement?.insertBefore(el, nextSibling);
				});
				await check(page, 0, false);
				await expect(page.locator(ITEMS)).toHaveText(["Sweden", "Poland"]);
				await activate(page, -1);
				await page.keyboard.press("Backspace");
				await expect(page.locator(ITEMS)).toHaveText(["Sweden"]);
				await expect.poll(() => focus(page)).toBe("Sweden");
			});
		});

		test.describe("across controls", () => {
			const button = `<button type="button" id="list-button" popovertarget="list-popover" aria-controls="list">Choose</button>`;
			const input = `<input type="text" id="list-input" aria-controls="list" aria-label="Filter">`;
			const before = `<u-listboxcontent id="content"></u-listboxcontent>`;
			const beforeButton = (options = THREE) =>
				`${before}${button}<div id="list-popover" popover>${input}<u-listbox id="list"><ul>${options}</ul></u-listbox></div>`;
			const beforeInput = (options = THREE) =>
				`${button}<div id="list-popover" popover>${before}${input}<u-listbox id="list"><ul>${options}</ul></u-listbox></div>`;

			test("reaches the items before the button from the input inside the popover", async ({
				page,
			}) => {
				await mount(page, beforeButton());
				await page.locator(BUTTON).click();
				await expectState(page, { open: true, focus: "input", ...NONE });

				await page.keyboard.press("ArrowLeft");
				await expect.poll(() => focus(page)).toBe("Poland");
				await expectState(page, {
					open: true,
					active: [],
					pointers: ["Poland"], // Pointed to from the input with focus, inside the popover, and from the button and <u-listbox> too
				});
				await page.keyboard.press("ArrowRight"); // Releases from the last item
				await expectState(page, { open: true, focus: "input", ...NONE });

				await page.keyboard.press("ArrowLeft");
				await page.keyboard.press("Backspace"); // Removes Poland
				await expect(page.locator(ITEMS)).toHaveText(["Norway", "Sweden"]);
				await expect.poll(() => focus(page)).toBe("Sweden"); // The previous item
				await expectState(page, {
					open: true,
					focus: "input",
					checked: ["Norway", "Sweden"],
				});
			});

			test("removes an item before the button that is pressed while the popover is open", async ({
				page,
			}) => {
				const errors: string[] = [];
				page.on("pageerror", (error) => errors.push(error.message));
				await mount(page, beforeButton());
				await page.locator(BUTTON).click();
				await expectState(page, { open: true, focus: "input" });

				await press(page, 2); // Outside the popover, which closes it
				await expect(page.locator(ITEMS)).toHaveText(["Norway", "Sweden"]);
				await expectState(page, { checked: ["Norway", "Sweden"] });
				await settled(page);
				expect(errors).toEqual([]);
			});

			test("reaches the items before the input inside from its button with ArrowLeft, without opening the popover", async ({
				page,
			}) => {
				const item = { active: [], pointers: ["Poland"] }; // No option, as the item is active
				await mount(page, beforeInput());
				await page.locator(BUTTON).focus();
				await page.keyboard.press("ArrowLeft");
				await expectState(page, { open: false, focus: "button", ...item });
				await page.keyboard.press("ArrowRight"); // Releases from the last item
				await expectState(page, { open: false, focus: "button", ...NONE });

				await page.locator(BUTTON).click();
				await expectState(page, { open: true, focus: "input", ...NONE });
				await page.keyboard.press("ArrowLeft");
				await expectState(page, { open: true, focus: "input", ...item });
				await page.keyboard.press("ArrowRight");
				await expectState(page, { open: true, focus: "input", ...NONE });

				await page.locator(BUTTON).focus(); // Still open
				await page.keyboard.press("ArrowLeft");
				await expectState(page, { open: true, focus: "button", ...item });
			});

			test("gives keys to the elements of the listbox in document order, until one handles the key", async ({
				page,
			}) => {
				await mount(
					page,
					`${before}${button}<div id="list-popover" popover><u-listboxcontent id="inside"></u-listboxcontent>${input}<u-listbox id="list"><ul>${THREE}</ul></u-listbox></div>`,
				);
				const owner = (page: Page) =>
					page.evaluate(() => {
						const id = document.activeElement?.getAttribute(
							"aria-activedescendant",
						);
						return (
							(id &&
								document.getElementById(id)?.closest("u-listboxcontent")?.id) ||
							null
						);
					});
				await expect(page.locator(ITEMS)).toHaveCount(3);
				await expect(page.locator("#inside [role='option']")).toHaveCount(3);
				await page.locator(BUTTON).click();
				await expectState(page, { open: true, focus: "input", ...NONE });

				await page.keyboard.press("ArrowLeft"); // Both have items, so the one before the button is first
				await expect.poll(() => focus(page)).toBe("Poland");
				expect(await owner(page)).toBe("content");
				await expect(page.locator("[data-activedescendant]")).toHaveCount(1);

				await page.keyboard.press("ArrowRight"); // Releases from the last item
				await page
					.locator("#inside [role='option']")
					.nth(1)
					.dispatchEvent("mousedown");
				expect(await owner(page)).toBe("inside");
				await page.keyboard.press("Backspace"); // Left alone by the first, as it has no active item, so the second removes Sweden
				await expect(page.locator(ITEMS)).toHaveText(["Norway", "Poland"]);
				await expect(page.locator("#inside [role='option']")).toHaveText([
					"Norway",
					"Poland",
				]);
				await expect.poll(() => focus(page)).toBe("Norway");
				expect(await owner(page)).toBe("inside");
			});

			test("leaves ArrowLeft on the button alone without items before the input inside", async ({
				page,
			}) => {
				await mount(page, beforeInput(`${li("Norway")}${li("Sweden")}`));
				await page.locator(BUTTON).focus();
				await page.keyboard.press("ArrowLeft");
				await settled(page);
				await expectState(page, { open: false, focus: "button", ...NONE });
			});

			test("has no active option after ArrowRight on the last item before a button, open or closed, until the next key", async ({
				page,
			}) => {
				const options = `${li("Norway")}${li("Sweden", "checked")}${li("Poland", "checked")}`;
				await mount(
					page,
					`${before}<button type="button" id="list-button" popovertarget="list" aria-controls="list">Choose</button><u-listbox popover id="list"><ul>${options}</ul></u-listbox>`,
				);
				await page.locator(BUTTON).focus();
				await page.keyboard.press("ArrowLeft");
				await expect.poll(() => focus(page)).toBe("Poland");
				await page.keyboard.press("ArrowRight"); // Releases from the last item
				await expectState(page, { open: false, focus: "button", ...NONE });

				await page.locator(BUTTON).click();
				await expectState(page, { open: true, ...at("Sweden") });
				await page.keyboard.press("ArrowLeft");
				await expect.poll(() => focus(page)).toBe("Poland");
				await page.keyboard.press("ArrowRight");
				await expectState(page, { open: true, focus: "button", ...NONE }); // Not back at the selected option
				await page.keyboard.press("ArrowDown");
				await expectState(page, { open: true, ...at("Norway") }); // From the top
			});
		});

		test.describe("radio", () => {
			test.beforeEach(async ({ page }) => {
				await mount(
					page,
					content(
						`${li("Norway", "checked", "radio")}${li("Sweden", "", "radio")}`,
					),
				);
				await expect(page.locator(ITEMS)).toHaveText(["Norway"]);
			});

			test("shows a selected radio as an item in a read only listbox", async ({
				page,
			}) => {
				const item = page.locator(ITEMS);
				await expect(page.locator("#content")).toHaveAttribute(
					"aria-readonly",
					"true",
				);
				await expect(item).toHaveAttribute("tabindex", "-1");
				await expect(item).not.toHaveAttribute("aria-readonly"); // Not allowed on an option
				expect(
					await item.evaluate((el) => getComputedStyle(el, "::after").content),
				).toBe("none"); // No remove symbol
				await expectNoAxeViolations(page, "main", ["aria-allowed-role"]);
			});

			test("never removes the item of a radio", async ({ page }) => {
				await page.locator(INPUT).focus();
				await page.keyboard.press("ArrowLeft");
				expect(await focus(page)).toBe("Norway"); // Reachable, to be read
				for (const key of ["Backspace", "Enter", " "])
					await page.keyboard.press(key);
				await press(page, 0);
				await page.locator(ITEMS).evaluate((el: HTMLElement) => el.click()); // A press by assistive technology
				await settled(page);
				await expect(page.locator(ITEMS)).toHaveText(["Norway"]);
				await expect(page.locator("#list input").first()).toBeChecked();
				expect(await focus(page)).toBe("Norway");
			});

			test("follows when another radio is picked", async ({ page }) => {
				await check(page, 1, true);
				await expect(page.locator(ITEMS)).toHaveText(["Sweden"]);
			});
		});

		test.describe("in a button", () => {
			const button = (options: string, before = "") =>
				`<main><label for="list-button">Country</label>${before}
				<button type="button" id="list-button" popovertarget="list" aria-controls="list"><u-listboxcontent id="inside"><span id="placeholder">None selected</span></u-listboxcontent></button>
				<u-listbox popover id="list"><ul>${options}</ul></u-listbox></main>`;

			test("works nested in the button, i.e. in a <span> next to an icon", async ({
				page,
			}) => {
				const icon = `<svg viewBox="0 0 24 24" aria-hidden="true"><g><path d="M0 0"/></g></svg>`;
				await mount(
					page,
					button(`${li("Norway")}${li("Sweden")}`).replace(
						/<u-listboxcontent.*<\/u-listboxcontent>/,
						`${icon}<span><span>$&</span></span>${icon}`,
					),
				);
				const inside = page.locator("#inside");
				await expect(
					page.locator("#list-button span span #inside"),
				).toHaveCount(1);
				for (const name of [
					"role",
					"tabindex",
					"hidden",
					"data-count",
					"aria-label",
					"aria-orientation",
				])
					await expect(inside).not.toHaveAttribute(name); // Not on its own, as it is in the button

				await check(page, 1, true);
				await expect(page.locator("#inside data")).toHaveText(["Sweden"]);
				await expect(page.locator("#placeholder")).toBeHidden();
				await check(page, 0, true);
				await expect(inside).toHaveAttribute("data-count", "2");
			});

			test("shows the placeholder, then the copy of one option, then the number of options", async ({
				page,
			}) => {
				await mount(page, button(`${li("Norway")}${li("Sweden")}`));
				const inside = page.locator("#inside");
				const placeholder = page.locator("#placeholder");
				const data = page.locator("#inside data");
				const count = () =>
					inside.evaluate((el) => getComputedStyle(el, "::before").content);

				await expect(placeholder).toBeVisible();
				await expect(data).toHaveCount(0);
				for (const name of ["role", "tabindex", "hidden", "data-count"])
					await expect(inside).not.toHaveAttribute(name);
				await expect(placeholder).not.toHaveAttribute("role"); // Not an item inside a button

				await check(page, 0, true);
				await expect(data).toHaveText(["Norway"]);
				await expect(data).toHaveAttribute("value", "Norway");
				for (const name of ["role", "tabindex"])
					await expect(data).not.toHaveAttribute(name);
				await expect(placeholder).toBeHidden();
				await expect(inside).not.toHaveAttribute("data-count");

				await check(page, 1, true);
				await expect(data).toHaveCount(0);
				await expect(inside).toHaveAttribute("data-count", "2");
				expect(await count()).toContain("selected");
				await expect(placeholder).toBeHidden();
				await expectNoAxeViolations(page, "main");

				await check(page, 0, false);
				await check(page, 1, false);
				await expect(placeholder).toBeVisible();
				await expect(placeholder).toHaveText("None selected"); // Never changed
				await expect(inside).not.toHaveAttribute("data-count");
			});

			test("only shows the number when the items are right before the button, and leads to them", async ({
				page,
			}) => {
				await mount(
					page,
					button(
						`${li("Norway", "checked")}${li("Sweden")}`,
						`<u-listboxcontent id="content"></u-listboxcontent>`,
					),
				);
				const inside = page.locator("#inside");
				await expect(page.locator(ITEMS)).toHaveText(["Norway"]);
				await expect(inside).toHaveAttribute("data-bridge", "");
				await expect(inside).toHaveAttribute("data-count", "1");
				await expect(page.locator("#inside data")).toHaveCount(0);
				await expectNoAxeViolations(page, "main");

				await page.locator(BUTTON).focus();
				await page.keyboard.press("ArrowLeft");
				expect(await focus(page)).toBe("Norway");
				await page.keyboard.press("ArrowRight");
				expect(await focus(page)).toBe("list-button");
				await activate(page, 0);
				await page.keyboard.press("s"); // Typeahead on the button
				await expectState(page, { open: true, ...at("Sweden") });
			});

			test("passes a character on an item to the input inside the popover", async ({
				page,
			}) => {
				await mount(
					page,
					`<u-listboxcontent id="content"></u-listboxcontent>
					<button type="button" id="list-button" popovertarget="list-popover" aria-controls="list">Choose</button>
					<div id="list-popover" popover><input type="text" id="list-input" aria-controls="list" aria-label="Filter"><u-listbox id="list"><ul>${THREE}</ul></u-listbox></div>`,
				);
				await activate(page, 0);
				await expect(page.locator(BUTTON)).toBeFocused();
				await page.keyboard.press("s");
				await expectState(page, { open: true, focus: "input", value: "s" });
			});

			test("removes an item with Space on the button", async ({ page }) => {
				await mount(
					page,
					button(THREE, `<u-listboxcontent id="content"></u-listboxcontent>`),
				);
				await page.locator(BUTTON).focus();
				await page.keyboard.press("ArrowLeft");
				await page.keyboard.press(" ");
				await expect(page.locator(ITEMS)).toHaveText(["Norway", "Sweden"]);
				await expect.poll(() => focus(page)).toBe("Sweden");
				await settled(page);
				await expectState(page, { open: false });
			});
		});

		test.describe("placement", () => {
			test("renders what is selected when its trigger is connected after it, and after the <u-listbox>", async ({
				page,
			}) => {
				await page.evaluate((options) => {
					const template = document.createElement("template");
					template.innerHTML = `<u-listbox id="list" popover><ul>${options}</ul></u-listbox>
						<u-listboxcontent id="content"></u-listboxcontent><input type="text" id="list-input" aria-controls="list" aria-label="Filter">`;
					document.body.replaceChildren();
					for (const el of [...template.content.children])
						document.body.append(el); // One at a time, like a framework inserting nodes
				}, THREE);
				await expect(page.locator(ITEMS)).toHaveText([
					"Norway",
					"Sweden",
					"Poland",
				]);
				await expect(page.locator("#content")).not.toHaveAttribute("tabindex"); // Not its own host, as the input is
			});

			for (const [how, attrs] of [
				["connected", `aria-controls="list"`],
				["given aria-controls", ""],
			])
				test(`renders what is selected when its trigger is ${how} later, once the trigger gets focus`, async ({
					page,
				}) => {
					const input = `<input type="text" id="list-input" ${attrs} aria-label="Filter">`;
					await mount(
						page,
						`<u-listboxcontent id="content"></u-listboxcontent>${attrs ? "" : input}
						<u-listbox id="list"><ul>${THREE}</ul></u-listbox>`,
					);
					await settled(page); // Past the render of the element itself after it is connected
					await expect(page.locator(ITEMS)).toHaveCount(0);
					await page.evaluate((input) => {
						const content = document.getElementById("content") as HTMLElement;
						if (content.nextElementSibling?.id !== "list-input")
							content.insertAdjacentHTML("afterend", input);
						content.nextElementSibling?.setAttribute("aria-controls", "list");
					}, input);
					await settled(page);
					await expect(page.locator(ITEMS)).toHaveCount(0); // Nothing tells of a control outside, so it is set up when it gets focus

					await page.locator(INPUT).focus();
					await expect(page.locator(ITEMS)).toHaveText([
						"Norway",
						"Sweden",
						"Poland",
					]);
					await expect(page.locator("#content")).not.toHaveAttribute(
						"tabindex",
					); // Not its own host, as the input is
					await page.keyboard.press("ArrowLeft");
					await expect.poll(() => focus(page)).toBe("Poland"); // The last item
				});

			test("prevents a click in a <label> from reaching its input", async ({
				page,
			}) => {
				await mount(
					page,
					`<label>Countries <u-listboxcontent id="content"></u-listboxcontent>
					<input type="text" id="list-input" aria-controls="list"></label>
					<u-listbox id="list" popover><ul>${THREE}</ul></u-listbox>`,
				);
				await activate(page, 0);
				await settled(page);
				expect(await focus(page)).toBe("Norway");
				await expectState(page, { open: false });
				await press(page, 0);
				await expect(page.locator(ITEMS)).toHaveText(["Sweden", "Poland"]);
				await settled(page);
				await expectState(page, { open: false });
			});

			for (const [name, trigger] of [
				[
					"button",
					`<button type="button" id="list-button" popovertarget="list" aria-controls="list">Choose</button>`,
				],
				["input", `<input type="text" id="list-input" aria-controls="list">`],
			])
				test(`removes an item in a <label> pressed while the popover is open (${name})`, async ({
					page,
				}) => {
					await mount(
						page,
						`<label>Countries <u-listboxcontent id="content"></u-listboxcontent>
						${trigger}</label>
						<u-listbox id="list" popover><ul>${THREE}</ul></u-listbox>`,
					);
					await page.locator(`#list-${name}`).click();
					await expectState(page, { open: true });
					await press(page, 0);
					await expect(page.locator(ITEMS)).toHaveText(["Sweden", "Poland"]);
					await settled(page);
					await expectState(page, { open: false }); // The press outside closes, and the <label> does not open it again
				});

			test("leads from the input it is right before, next to the <u-listbox>", async ({
				page,
			}) => {
				await mount(
					page,
					`<div><u-listboxcontent id="content"></u-listboxcontent>
					<input type="text" id="list-input" aria-controls="list" aria-label="Filter"><u-listbox id="list"><ul>${THREE}</ul></u-listbox></div>`,
				);
				await expect(page.locator(ITEMS)).toHaveCount(3);
				await page.locator(INPUT).focus();
				await page.keyboard.press("ArrowLeft");
				expect(await focus(page)).toBe("Poland");
				await page.keyboard.press("Backspace");
				await expect(page.locator(ITEMS)).toHaveCount(2);
				await expect.poll(() => focus(page)).toBe("Sweden");
				await page.keyboard.press("ArrowRight");
				expect(await focus(page)).toBe("list-input");
			});

			test("makes the item pressed active", async ({ page }) => {
				await mount(
					page,
					`<div><u-listboxcontent id="content"></u-listboxcontent>
					<input type="text" id="list-input" aria-controls="list" aria-label="Filter"><u-listbox id="list"><ul>${THREE}</ul></u-listbox></div>`,
				);
				await expect(page.locator(ITEMS)).toHaveCount(3);
				await page.mouse.move(...(await point(page, 0)));
				await page.mouse.down();
				expect(await focus(page)).toBe("Norway");
				await expect(page.locator(INPUT)).toBeFocused(); // The press is left to <u-listboxcontent>, which moves focus to the input
				await page.mouse.up();
				await expect(page.locator(ITEMS)).toHaveText(["Sweden", "Poland"]);
				await expect.poll(() => focus(page)).toBe("Sweden");
			});

			for (const [where, markup] of [
				[
					"right before its list",
					`<u-listbox id="list"><u-listboxcontent id="content"></u-listboxcontent><ul>${THREE}</ul></u-listbox>`,
				],
				[
					"after its list",
					`<u-listbox id="list"><ul>${THREE}</ul><u-listboxcontent id="content"></u-listboxcontent></u-listbox>`,
				],
				[
					"in a button pointing to it only by popovertarget",
					`<button type="button" popovertarget="list"><u-listboxcontent id="content">Choose</u-listboxcontent></button>
					<u-listbox popover id="list"><ul>${THREE}</ul></u-listbox>`,
				],
				[
					"right before a button pointing to another id",
					`<u-listboxcontent id="content"></u-listboxcontent><button type="button" aria-controls="other">Choose</button>
					<u-listbox id="list"><ul>${THREE}</ul></u-listbox>`,
				],
			]) {
				test(`is not connected to the <u-listbox> ${where}`, async ({
					page,
				}) => {
					await mount(page, markup);
					await expect(page.locator("#list li").first()).toHaveAttribute(
						"role",
						"option",
					);
					await settled(page);
					await expect(page.locator("#content [slot]")).toHaveCount(0); // Renders nothing
					await expect(page.locator("#content")).not.toHaveAttribute(
						"data-count",
					);
				});
			}

			test("works inside a shadow root", async ({ page }) => {
				await mount(page, `<div id="host"></div>`);
				await page.evaluate((markup) => {
					const host = document.getElementById("host") as HTMLElement;
					host.attachShadow({ mode: "open" }).innerHTML = markup;
				}, content());
				await expect(page.locator(ITEMS)).toHaveCount(3);
				await activate(page, -1);
				await page.keyboard.press("Backspace");
				await expect(page.locator(ITEMS)).toHaveText(["Norway", "Sweden"]);
				await expect(page.locator(ITEMS).last()).toHaveAttribute(
					"data-activedescendant",
					"",
				);
				expect(await focus(page)).toBe("Sweden");
			});

			test("keeps a declarative shadow root, with its style", async ({
				page,
			}) => {
				await page.evaluate(async (options) => {
					const { UHTMLListboxContentShadowRoot } = await import(
						"/packages/u-listbox/u-listbox.ts" as string
					);
					document.body.setHTMLUnsafe(`
						<u-listboxcontent id="content">${UHTMLListboxContentShadowRoot}</u-listboxcontent>
						<input type="text" id="list-input" aria-controls="list" aria-label="Filter">
						<u-listbox id="list"><ul>${options}</ul></u-listbox>`);
				}, THREE);
				await expect(page.locator(ITEMS)).toHaveCount(3);
				await expect(page.locator(ITEMS).first()).toBeVisible();
				const shadow = await page.locator("#content").evaluate((el) => ({
					slots: el.shadowRoot?.querySelectorAll("slot").length,
					styles: el.shadowRoot?.querySelectorAll("style").length,
					sheets: el.shadowRoot?.adoptedStyleSheets.length, // Not styled again, as the template brought the style
				}));
				expect(shadow).toEqual({ slots: 2, styles: 1, sheets: 0 });
			});
		});

		test.describe("without a <u-listbox>", () => {
			const consumer = `<main><u-listboxcontent id="content" aria-label="Filters">
				<data value="1">One</data><button type="button" value="2">Two</button><a href="#three">Three</a>
			</u-listboxcontent></main>`;
			// Logs each click, and removes the item clicked, as the consumer does
			const remove = (page: Page, prevent = false) =>
				page.evaluate((prevent) => {
					window.__clicks = [];
					document.addEventListener("click", (event) => {
						const el = event.target as HTMLElement;
						window.__clicks.push(el.textContent?.trim() || "");
						if (prevent) event.preventDefault();
						else if (el.parentElement?.id === "content") el.remove();
					});
				}, prevent);
			const clicks = (page: Page) => page.evaluate(() => window.__clicks);

			test.beforeEach(async ({ page }) => {
				await mount(page, consumer);
				await expect(page.locator(ITEMS)).toHaveText(["One", "Two", "Three"]);
			});

			test("announces a removal by the aria-label of the consumer, and restores it", async ({
				page,
			}) => {
				await page
					.locator(ITEMS)
					.nth(1)
					.evaluate((el) => el.setAttribute("aria-label", "Second"));
				await remove(page);
				await recordAnnounced(page);
				await page.locator("#content").focus();
				await page.keyboard.press("ArrowRight");
				await page.keyboard.press("ArrowRight");
				await page.keyboard.press("Backspace"); // Removes Three, so Two becomes active
				await expect.poll(() => focus(page)).toBe("Two");
				expect(await announced(page)).toEqual([
					"Removed Three, Second, Press to remove", // The name it has, from the consumer
				]);
				await expect
					.poll(() => page.locator(ITEMS).nth(1).getAttribute("aria-label"))
					.toBe("Second"); // Restored after a moment
			});

			test("makes every child an item, and itself the tab stop", async ({
				page,
			}) => {
				const el = page.locator("#content");
				expect(
					await page
						.locator(ITEMS)
						.evaluateAll((els) => els.map((el) => el.getAttribute("tabindex"))),
				).toEqual(["-1", "-1", "-1"]);
				await expect(el).toHaveAttribute("role", "listbox");
				await expect(el).toHaveAttribute("aria-label", "Filters"); // The name of the consumer is kept
				await expect(el).toHaveAttribute("tabindex", "0");
				await expect(page.locator("#content [slot]")).toHaveCount(0); // Renders nothing
				await expectNoAxeViolations(page, "main");

				await el.focus();
				expect(await focus(page)).toBe("One");
				await page.keyboard.press("ArrowRight");
				expect(await focus(page)).toBe("Two");
				await page.keyboard.press("ArrowRight");
				expect(await focus(page)).toBe("Three");
				await page.keyboard.press("ArrowRight");
				await page.keyboard.press("ArrowDown");
				await page.keyboard.press("Home");
				await page.keyboard.press("x");
				expect(await focus(page)).toBe("Three"); // No trigger to move to, and other keys are left alone
				await page.keyboard.press("ArrowLeft");
				await page.keyboard.press("ArrowLeft");
				await page.keyboard.press("ArrowLeft");
				expect(await focus(page)).toBe("One"); // Stays on the first
			});

			test("clicks an item on Backspace, and moves focus when the consumer removes it", async ({
				page,
			}) => {
				await remove(page);
				await recordAnnounced(page);
				await recordLabels(page, "#content");
				await page.locator("#content").focus(); // Not by a press, as a click on the element itself is logged
				await page.keyboard.press("ArrowRight");
				await page.keyboard.press("ArrowRight");
				const spoken = await recordSpoken(page);
				await page.keyboard.press("Backspace");
				await expect(page.locator(ITEMS)).toHaveText(["One", "Two"]);
				await expect.poll(() => focus(page)).toBe("Two");
				await page.keyboard.press("Backspace");
				await expect.poll(() => focus(page)).toBe("One");
				await page.keyboard.press("Backspace");
				await expect(page.locator(ITEMS)).toHaveCount(0);
				await expect.poll(() => focus(page)).toBe("content"); // Itself, as there is nothing else to move to
				await expect(page.locator("#content")).not.toHaveAttribute("hidden"); // Not toBeVisible, as it has no size without items
				expect(await clicks(page)).toEqual(["Three", "Two", "One"]);
				expect(await announced(page)).toEqual([
					"Removed Three, Two, Press to remove",
					"Removed Two, One, Press to remove",
				]); // Through the item becoming active
				await expect
					.poll(() => labels(page))
					.toEqual(["Removed One, Filters", "Filters"]); // Through the name of the element itself, which the consumer has set, as no item is left to announce it, and restored after a moment
				expect(await spoken()).toEqual([]); // Not through the live region

				await page.evaluate(() =>
					(document.activeElement as HTMLElement).blur(),
				);
				await expect(page.locator("#content")).toBeHidden(); // Once focus leaves
			});

			test("clicks the item on Enter and Space", async ({ page }) => {
				await remove(page, true);
				await page.locator("#content").focus();
				await page.keyboard.press("Enter");
				await page.keyboard.press(" ");
				await page.keyboard.press("ArrowRight");
				await page.keyboard.press("Enter");
				await page.keyboard.press("ArrowRight");
				await page.keyboard.press(" ");
				expect(await clicks(page)).toEqual(["One", "One", "Two", "Three"]); // A link too, so it is followed
			});

			test("makes an item that gets focus anyway active, and handles keys from itself", async ({
				page,
			}) => {
				await remove(page);
				await page.locator(ITEMS).nth(1).focus(); // As by a screen reader
				expect(
					await page.locator("#content").getAttribute("aria-activedescendant"),
				).toBe(await page.locator(ITEMS).nth(1).getAttribute("id"));
				await page.keyboard.press("ArrowRight");
				expect(await focus(page)).toBe("Three");
				await expect(page.locator("#content")).toBeFocused();
			});

			test("clicks an item on a press anywhere on it, also a <button> and an <a>", async ({
				page,
			}) => {
				await remove(page, true); // Only logs, so every item stays where it is
				for (const index of [0, 1, 2]) await press(page, index);
				expect(await clicks(page)).toEqual(["One", "Two", "Three"]); // On its text, and not only on its remove symbol
				expect(await focus(page)).toBe("Three"); // The item pressed is active
				await expect(page.locator("#content")).toBeFocused();
			});

			test("keeps a new element with the same value active", async ({
				page,
			}) => {
				await activate(page, 0);
				await page.evaluate(() => {
					const data = document.createElement("data");
					data.value = "1";
					data.textContent = "Uno";
					document.querySelector("#content data")?.replaceWith(data);
				});
				await expect.poll(() => focus(page)).toBe("Uno");
				expect(await announcing(page)).toEqual([]); // Not announced as removed
			});
		});
	});

	test("filters again when data-nofilter is removed, and leaves what was hidden to the consumer when it is set", async ({
		page,
	}) => {
		await mount(page, popover(COUNTRIES).replace(" popover>", ">"));
		const ALL = ["Norway", "Sweden", "Poland"];

		await page.locator(INPUT).fill("nor");
		await expectState(page, { shown: ["Norway"] });
		await page
			.locator(LISTBOX)
			.evaluate((el) => el.setAttribute("data-nofilter", ""));
		await page.locator(INPUT).fill("swe");
		await expectState(page, { shown: ["Norway"] }); // What was hidden stays, as the consumer now hides
		await page.locator(LISTBOX).evaluate((el) => {
			for (const li of el.querySelectorAll("li")) li.hidden = false; // As the consumer
		});
		await expectState(page, { shown: ALL });
		await page
			.locator(LISTBOX)
			.evaluate((el) => el.removeAttribute("data-nofilter"));
		await expectState(page, { shown: ["Sweden"] });
	});

	test("names a group by its title, also when the title is replaced, and over a name from the consumer", async ({
		page,
	}) => {
		await mount(
			page,
			popover(
				`${li("Norway")}<li><strong>Central</strong><ul aria-labelledby="other">${li("Poland")}</ul></li>`,
			),
		);
		const group = page.locator(`${LIST} li ul`);
		const title = () => page.locator(`${LIST} strong`);

		await expect(title()).toHaveAttribute("aria-hidden", "true");
		await expect(group).toHaveAttribute(
			"aria-labelledby",
			(await title().getAttribute("id")) || "missing",
		); // <u-listbox> owns the name of a group
		await title().evaluate((el) => {
			el.replaceWith(
				Object.assign(document.createElement("strong"), {
					textContent: "Middle",
				}),
			);
		});
		await settled(page);
		await expect(title()).toHaveAttribute("aria-hidden", "true");
		await expect(group).toHaveAttribute(
			"aria-labelledby",
			(await title().getAttribute("id")) || "missing",
		);
	});

	test.describe("output", () => {
		// A text for when there are no options, after the <u-listbox> and pointing to it
		const inline = (text: string, options = COUNTRIES, attrs = "") => `
			<main>
				<input type="text" id="list-input" aria-controls="list" aria-label="Filter">
				<u-listbox id="list" ${attrs}><ul>${options}</ul></u-listbox>
				<output for="list">${text}</output>
				<input id="list-after" aria-label="After">
			</main>`;
		const OUTPUT = "main output";
		const write = (page: Page, selector: string, html: string) =>
			page.locator(selector).evaluate((el, markup) => {
				el.innerHTML = markup;
			}, html);

		test("shows the <output> only while no options are showing", async ({
			page,
		}) => {
			await mount(page, inline("No results"));
			const output = page.locator(OUTPUT);

			await expect(output).toHaveAttribute("hidden", "");
			await expect(output).toHaveAttribute("aria-live", "off"); // Announced by <u-listbox>, so not also by the browser
			await enter(page, INLINE_INPUT);
			await page.keyboard.type("zz");
			await expectState(page, { shown: [] });
			await expect(output).toBeVisible();
			await expect(page.locator(LIST)).toHaveAttribute("hidden", "");
			await expectNoAxeViolations(page, "main");

			await page.keyboard.press("Backspace");
			await page.keyboard.press("Backspace");
			await expectState(page, { shown: ["Norway", "Sweden", "Poland"] });
			await expect(output).toHaveAttribute("hidden", "");
			await expect(page.locator(LIST)).not.toHaveAttribute("hidden");
		});

		test("announces the text of the <output> instead of no hits", async ({
			page,
		}) => {
			await mount(page, inline("No results"));
			await enter(page, INLINE_INPUT);
			const spoken = await recordSpoken(page);

			await page.keyboard.type("zz");
			await expect.poll(spoken).toEqual(["No results"]);
			await page.keyboard.press("Backspace");
			await page.keyboard.press("Backspace");
			await expect.poll(spoken).toEqual(["No results", "3 hits"]);
		});

		test("announces the text of the <output> when it changes, and the hits when options are rendered, but not typing alone", async ({
			page,
		}) => {
			await mount(page, inline("Type to search", "", "data-nofilter"));
			await enter(page, INLINE_INPUT);
			const spoken = await recordSpoken(page);
			const said = ["Loading", "No results", "3 hits"];

			await page.keyboard.press("p");
			await page.waitForTimeout(700); // Past the 500 ms an announcement waits
			expect(await spoken()).toEqual([]); // Typing alone changes nothing with data-nofilter
			await write(page, OUTPUT, "Loading"); // Like the consumer does while waiting for an API
			await expect.poll(spoken).toEqual(said.slice(0, 1));
			await write(page, OUTPUT, "No results");
			await expect.poll(spoken).toEqual(said.slice(0, 2));
			await write(page, `${LIST} > ul`, COUNTRIES); // The text of the <output> is left as it was
			await expectState(page, { shown: ["Norway", "Sweden", "Poland"] });
			await expect(page.locator(OUTPUT)).toHaveAttribute("hidden", "");
			await expect.poll(spoken).toEqual(said);
		});
	});

	test("does not announce when an option is picked", async ({ page }) => {
		await mount(
			page,
			`<input type="text" id="list-input" aria-controls="list" aria-label="Filter"><u-listbox id="list"><ul>${COUNTRIES}</ul></u-listbox>`,
		);
		await enter(page, INLINE_INPUT);
		const spoken = await recordSpoken(page);

		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("Enter");
		await option(page, "Poland").click();
		await expectState(page, { checked: ["Sweden", "Poland"] });
		await page.waitForTimeout(700); // Past the 500 ms an announcement waits
		expect(await spoken()).toEqual([]);
	});

	// The input in the popover is emptied on close, which shows every option again while focus is back on the button
	for (const how of ["Escape", "a radio"]) {
		test(`does not announce hits after the popover closes by ${how}`, async ({
			page,
		}) => {
			const radios = `${li("Norway", "", "radio")}${li("Sweden", "", "radio")}${li("Poland", "", "radio")}`;
			await mount(page, popover(how === "a radio" ? radios : COUNTRIES));
			await enter(page, POPOVER_INPUT);
			await page.keyboard.type("swe");
			await page.waitForTimeout(700); // Past the 500 ms an announcement waits, so "1 hit" is spoken before recording
			const spoken = await recordSpoken(page);

			if (how === "Escape")
				await page.keyboard.press("Escape"); // Closes, as no option is active
			else {
				await page.keyboard.press("ArrowDown");
				await page.keyboard.press("Enter");
			}
			await expectState(page, { open: false, focus: "button", value: "" });
			await page.waitForTimeout(700);
			expect(await spoken()).toEqual([]);
		});
	}

	test("keeps the active option when a press is not on an option", async ({
		page,
	}) => {
		const options = `${COUNTRIES}<li><strong>Central</strong><ul>${li("Germany")}</ul><em id="text">More</em></li>`; // A text in a <li> around an option, as any other <li> is hidden
		await mount(page, popover(options));
		const sweden = { open: true, focus: "input", ...at("Sweden") };

		await enter(page, POPOVER_INPUT);
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("ArrowDown");
		await expectState(page, sweden);
		for (const selector of [`${LIST} strong`, "#text"]) {
			await page.locator(selector).click(); // The title of a group, and a text
			await settled(page);
			await expectState(page, { ...sweden, checked: [] });
		}
		await page.keyboard.press("ArrowDown");
		await expectState(page, at("Poland")); // Continues from where it was
	});

	for (const [around, wrap] of [
		["nothing focusable", (html: string) => html],
		[
			"a focusable element",
			(html: string) => `<main tabindex="-1">${html}</main>`, // Takes focus from a press on a text inside it
		],
	] as const)
		test(`stays open by a press on a text in the popover outside the list, with ${around} around it`, async ({
			page,
		}) => {
			const text = `<p id="text">Pick some</p><u-listbox`;
			await mount(page, wrap(popover().replace("<u-listbox", text)));
			await enter(page, POPOVER_INPUT);
			await page.keyboard.press("ArrowDown");
			await page.keyboard.press("ArrowDown");
			await expectState(page, at("Sweden"));
			const kept = around === "nothing focusable"; // A focusable element around takes focus, which is then outside the controls and options, so no option is active
			const active = kept ? at("Sweden") : NONE;

			const box = await page.locator("#text").boundingBox();
			if (!box) throw new Error("The text is not rendered");
			await page.mouse.move(box.x + 2, box.y + box.height / 2);
			await page.mouse.down();
			await settled(page);
			await expectState(page, { open: true, ...active }); // The press moved focus away from the input, but keeps the popover open
			await page.mouse.up();
			const focus = kept ? "body" : "main";
			await settled(page);
			await expectState(page, { focus, open: true, ...active }); // The click does not move focus back, as the press was outside the <u-listbox>

			await page.locator("#text").click(); // Also in one go
			await settled(page);
			await expectState(page, { focus, open: true, ...active });

			await page.locator(INPUT).focus();
			await page.keyboard.press("ArrowDown");
			await expectState(page, {
				focus: "input",
				open: true,
				...at(kept ? "Poland" : "Norway"), // Continues from where it was, or starts over as focus entered from outside
			});
		});

	test("moves focus back to the input by a press on the padding of the <u-listbox>", async ({
		page,
	}) => {
		await mount(page, popover(COUNTRIES, 'style="padding: 30px"'));
		await enter(page, POPOVER_INPUT);
		await page.keyboard.press("ArrowDown");
		await expectState(page, at("Norway"));

		const box = await page.locator(LISTBOX).boundingBox();
		if (!box) throw new Error("The listbox is not rendered");
		await page.mouse.click(box.x + 8, box.y + 8); // On the <u-listbox> itself, which is no control to open from
		await settled(page);
		await expectState(page, {
			open: true,
			focus: "input", // Not left on <body>, where keys do nothing
			checked: [],
			...at("Norway"),
		});
		await page.keyboard.press("ArrowDown");
		await expectState(page, at("Sweden")); // Continues from where it was
	});

	test("picks by a press on a <label> while the text in the input is selected", async ({
		page,
	}) => {
		await mount(page, outside("o"));
		const input = page.locator(INPUT);
		await input.click();
		await expectState(page, { open: true, focus: "input" });
		await input.evaluate((el: HTMLInputElement) => el.select()); // Like Tab into an input with text does. Focus on the input restores it, and Chromium does not click from a <label> while text is selected

		for (const checked of [["Norway"], ["Norway", "Poland"]]) {
			await option(page, checked[checked.length - 1])
				.locator("label")
				.click({ force: true });
			await expectState(page, { open: true, focus: "input", checked });
		}
		expect(
			await input.evaluate((el: HTMLInputElement) => [
				el.selectionStart,
				el.selectionEnd,
			]),
		).toEqual([0, 1]); // The text is still selected
	});

	for (const [name, select] of [
		["the input", "#list-input"],
		["the page", "#elsewhere"],
	]) {
		test(`picks and moves focus back to the input by a press on an option that can not be selected, while text in ${name} is selected`, async ({
			page,
		}) => {
			await mount(
				page,
				`<style>u-listbox li { user-select: none; -webkit-user-select: none }</style>
				<p id="elsewhere">Some text</p>${outside("o")}`,
			);
			const input = page.locator(INPUT);
			await input.click();
			await expectState(page, { open: true, focus: "input" });
			await page.evaluate((selector) => {
				const el = document.querySelector(selector);
				if (el instanceof HTMLInputElement) el.select();
				else getSelection()?.selectAllChildren(el as Node);
			}, select); // A selection outside the <u-listbox>, which the press on an option without selectable text keeps

			await option(page, "Poland").locator("label").click({ force: true });
			await expectState(page, {
				open: true,
				focus: "input",
				checked: ["Poland"],
			});
		});
	}

	test("leaves Escape in a search input with text to the browser, which can empty it before closing", async ({
		page,
		browserName,
	}) => {
		await mount(page, outside("o", "search"));
		await page.locator(INPUT).click();
		await expectState(page, { open: true, focus: "input", value: "o" });

		await page.keyboard.press("Escape");
		await settled(page);
		const emptied = (await page.locator(INPUT).inputValue()) === "";
		if (browserName !== "webkit") expect(emptied).toBe(true); // Chromium and Firefox empty a search input with text on Escape, and do nothing more
		await expectState(page, { open: emptied, focus: "input" }); // Otherwise closed, with the text kept, as <u-listbox> never empties an input outside

		await page.keyboard.press("Escape");
		await expectState(page, {
			open: false,
			focus: "input",
			value: emptied ? "" : "o",
		});
	});

	test("lets text in an option be selected, and leaves focus on the option until a key", async ({
		page,
	}) => {
		const selected = () => page.evaluate(() => `${getSelection()}`.trim());
		await mount(page, popover());
		await enter(page, POPOVER_INPUT);

		await option(page, "Sweden").locator("label").click({ force: true }); // A press alone selects nothing, so the click moves focus back to the input
		await expectState(page, { focus: "input", checked: ["Sweden"] });
		expect(await selected()).toBe("");

		const box = await option(page, "Poland").locator("label").boundingBox();
		if (!box) throw new Error("The option is not rendered");
		const y = box.y + box.height / 2;
		await page.mouse.move(box.x + box.width - 1, y); // From the end of the text and back over it. Not a double click, as Chromium does not select by a double click in a <label>
		await page.mouse.down();
		await page.mouse.move(box.x + box.width / 2, y, { steps: 5 });
		await page.mouse.up();
		await expect.poll(selected).not.toBe(""); // A focus on the input would clear the selection
		expect("Poland").toContain(await selected());
		await expectState(page, {
			open: true,
			focus: "option:Poland", // Whether the option also is picked is left to the browser, as only WebKit checks from a <label> text was selected in
			...at("Poland"),
		});
		await page.keyboard.press("ArrowUp");
		await expectState(page, { focus: "input", ...at("Sweden") }); // A key moves focus back to the input
	});

	test("keeps the popover open when a press selecting text in a radio does not pick it", async ({
		page,
	}) => {
		const radios = ["Norway", "Sweden", "Poland"].map((text) =>
			li(text, "", "radio"),
		);
		await mount(page, popover(radios.join("")));
		await enter(page, POPOVER_INPUT);
		await page.evaluate(() =>
			addEventListener(
				"click",
				() => (window.__selected = `${getSelection()}`),
				{
					capture: true,
					once: true,
				},
			),
		); // What is selected by the time of the click, as closing the popover hides it

		const box = await option(page, "Poland").locator("label").boundingBox();
		if (!box) throw new Error("The option is not rendered");
		const y = box.y + box.height / 2;
		await page.mouse.move(box.x + box.width - 1, y); // From the end of the text and back over it
		await page.mouse.down();
		await page.mouse.move(box.x + box.width / 2, y, { steps: 5 });
		await page.mouse.up();
		await settled(page);
		expect(await page.evaluate(() => window.__selected)).not.toBe("");

		const picked = await option(page, "Poland").locator("input").isChecked(); // Left to the browser, as only WebKit checks from a <label> text was selected in
		await expectState(page, {
			open: !picked, // Only closed by the pick, and not by the press alone
			checked: picked ? ["Poland"] : [],
		});
	});

	test("follows a popover opened before it was defined", async ({ page }) => {
		await page.route("**/late.html", (route) =>
			route.fulfill({
				contentType: "text/html",
				body: `<!doctype html><body>${popover()}</body>`, // A page without the script, as test.html defines the element right away
			}),
		);
		await page.goto("late.html");
		await page.locator(BUTTON).click(); // Opens as plain HTML
		await expect(page.locator(LISTBOX)).toBeVisible();

		await page.evaluate(
			() => import("/packages/u-listbox/u-listbox.ts" as string),
		);
		await expect(page.locator(BUTTON)).toHaveAttribute("aria-expanded", "true");
		await page.locator(BUTTON).focus(); // Safari does not focus a button on a press
		await expectState(page, { open: true, ...NONE });
		await page.keyboard.press("ArrowDown");
		await expectState(page, {
			open: true,
			focus: "input",
			...at("Norway"),
		});
		await page.keyboard.press("Escape"); // Back to the input first, as an option is active
		await page.keyboard.press("Escape");
		await expectState(page, { open: false, ...NONE });
	});

	test("renders nothing after a reset when removed before the reset is followed", async ({
		page,
	}) => {
		await mount(
			page,
			`<form><u-listbox id="list" aria-label="Countries"><ul>${COUNTRIES}</ul></u-listbox></form>`,
		);
		const selected = await page.evaluate(async () => {
			const listbox = document.getElementById("list") as HTMLElement;
			const input = listbox.querySelector("input") as HTMLInputElement;
			input.checked = true; // By script, so the reset unchecks it
			document.querySelector("form")?.reset(); // Which only a render tells the option
			listbox.remove();
			await new Promise((resolve) => setTimeout(resolve, 100));
			return listbox.querySelector("li")?.getAttribute("aria-selected");
		});
		expect(selected).toBe("true"); // Not rendered once removed
	});

	test.describe("by touch", () => {
		test.use({ hasTouch: true });

		test("keeps focus on the input by a tap on the list around the options", async ({
			page,
		}) => {
			await mount(
				page,
				`<input type="text" id="list-input" aria-controls="list" aria-label="Filter">
				<u-listbox id="list"><ul style="padding: 30px">${COUNTRIES}</ul></u-listbox>`,
			);
			await page.locator(INPUT).tap();
			await expect(page.locator(INPUT)).toBeFocused();
			const box = await page.locator(LIST).boundingBox();
			if (!box) throw new Error("The list is not rendered");
			await page.touchscreen.tap(box.x + 8, box.y + 8); // In the padding of the list
			await settled(page);
			await expect(page.locator(INPUT)).toBeFocused(); // Focus on the list would close the virtual keyboard
		});

		test("picks and makes active the option that is tapped, with focus kept on the input", async ({
			page,
		}) => {
			await mount(page, popover());
			await page.locator(BUTTON).click();
			await expectState(page, { open: true, focus: "input", ...NONE });
			await option(page, "Sweden").locator("label").tap({ force: true });
			await settled(page);
			await expectState(page, {
				open: true,
				focus: "input", // Never on the option, which would close the virtual keyboard
				checked: ["Sweden"],
				...at("Sweden"),
			});
			await page.keyboard.press("ArrowDown");
			await expectState(page, { focus: "input", ...at("Poland") }); // Continues from the tapped option
		});

		test("picks the option that is tapped while the text in the input is selected", async ({
			page,
		}) => {
			await mount(page, outside("o"));
			const input = page.locator(INPUT);
			await input.tap();
			await expectState(page, { open: true, focus: "input" });
			await input.evaluate((el: HTMLInputElement) => el.select()); // Focus stays in the input by touch, and Chromium does not click from a <label> while text is selected
			await option(page, "Norway").locator("label").tap({ force: true });
			await settled(page);
			await expectState(page, {
				open: true,
				focus: "input",
				checked: ["Norway"], // Once, and not also by the <label>
			});
		});

		test("leaves a tap outside the <u-listbox> to the browser", async ({
			page,
		}) => {
			await mount(
				page,
				`${popover()}<input id="elsewhere" aria-label="Elsewhere">`,
			);
			await page.locator(BUTTON).click();
			await option(page, "Sweden").locator("label").tap({ force: true });
			await page.locator("#elsewhere").tap();
			await settled(page);
			await expect(page.locator("#elsewhere")).toBeFocused();
		});
	});

	test("follows a reset of a form that the options belong to by the form attribute", async ({
		page,
	}) => {
		await mount(
			page,
			`<form id="form"><button type="reset" id="reset">Reset</button></form>
			<u-listbox id="list"><ul>${li("Norway", 'form="form" checked')}${li("Sweden", 'form="form"')}</ul></u-listbox>`,
		);
		await option(page, "Norway").click();
		await option(page, "Sweden").click();
		await expectState(page, { checked: ["Sweden"], selected: ["Sweden"] });
		await page.locator("#reset").click();
		await expectState(page, { checked: ["Norway"], selected: ["Norway"] });
	});

	// Where routers prevent: on the document (Solid, Qwik), on the root container (React), and on the <a> (Vue, Svelte, Angular)
	for (const where of ["document", "container", "link"])
		for (const key of ["click", "Enter"]) {
			test(`closes on a link the consumer prevents, like a router does (on ${where}, by ${key})`, async ({
				page,
			}) => {
				const links = `<li><a href="#no">Norway</a></li><li><a href="#se">Sweden</a></li>`;
				await mount(page, popover(links));
				await page.evaluate((where) => {
					const prevent = (event: Event) =>
						(event.target as Element).closest?.("a") && event.preventDefault();
					const targets =
						where === "document"
							? [document]
							: where === "container"
								? [document.body]
								: document.querySelectorAll("a");
					for (const el of targets) el.addEventListener("click", prevent);
				}, where);

				await enter(page, POPOVER_INPUT);
				if (key === "click") await option(page, "Sweden").click();
				else {
					await page.keyboard.press("ArrowDown"); // An input has no active option until an arrow, and Enter without one does nothing
					await page.keyboard.press("Enter");
				}
				await expectState(page, { open: false, focus: "button", ...NONE });
				expect(await page.evaluate(() => location.hash)).toBe(""); // Left to the router
			});
		}

	// On the input, and on the document where React, Solid and Qwik listen: the first and the last a click reaches
	for (const where of ["input", "document"]) {
		test(`stays open when the consumer prevents the click on a radio (on ${where})`, async ({
			page,
		}) => {
			const radios = `${li("Norway", "", "radio")}${li("Sweden", "", "radio")}`;
			await mount(page, popover(radios));
			await page.locator(LISTBOX).evaluate((listbox, where) => {
				const prevent = (event: Event) =>
					(event.target as Element).closest?.("li") && event.preventDefault(); // Only on the options, not on the button opening
				const targets =
					where === "document"
						? [document]
						: listbox.querySelectorAll("li input");
				for (const el of targets) el.addEventListener("click", prevent);
			}, where);

			await enter(page, POPOVER_INPUT);
			await page.locator(`${LIST} label`).nth(1).click({ force: true });
			await settled(page);
			await expectState(page, { open: true, focus: "input", checked: [] }); // Not picked, so not closed either
			await page.keyboard.press("ArrowUp"); // From the clicked Sweden to Norway
			await page.keyboard.press("Enter");
			await settled(page);
			await expectState(page, { open: true, focus: "input", checked: [] });
		});
	}

	test("does not throw when the consumer removes popover as a radio is picked", async ({
		page,
	}) => {
		const errors: string[] = [];
		page.on("pageerror", (error) => errors.push(error.message));
		await mount(
			page,
			popover(`${li("Norway", "", "radio")}${li("Sweden", "", "radio")}`),
		);
		await page.evaluate(() =>
			document.addEventListener("change", () =>
				document.getElementById("list-popover")?.removeAttribute("popover"),
			),
		);

		await enter(page, POPOVER_INPUT);
		await option(page, "Sweden").click();
		await settled(page);
		await expectState(page, { checked: ["Sweden"] });
		expect(errors).toEqual([]);
	});

	test("closes when focus moves on after its button was removed with focus", async ({
		page,
	}) => {
		await mount(
			page,
			`<button type="button" id="list-button" popovertarget="list" aria-controls="list">Choose</button>
			<u-listbox popover id="list"><ul>${COUNTRIES}</ul></u-listbox>
			<input id="list-after" aria-label="After">`,
		);
		await page.locator(BUTTON).focus();
		await page.keyboard.press("ArrowDown");
		await expectState(page, { open: true });

		await page.locator(BUTTON).evaluate((el) => el.remove()); // Only Chromium tells by a blur
		await page.locator("#list-after").focus();
		await expectState(page, { open: false });
	});

	test("cleans up its controls when its id no longer is the one they point to", async ({
		page,
	}) => {
		const listbox = page.locator("u-listbox"); // Not by id, as it is renamed
		await mount(page, popover());
		for (const selector of [BUTTON, INPUT])
			await expect(page.locator(selector)).toHaveAttribute("role", "combobox");

		await listbox.evaluate((el) => el.setAttribute("id", "renamed"));
		for (const selector of [BUTTON, INPUT]) {
			const control = page.locator(selector);
			await expect(control).not.toHaveAttribute("role");
			await expect(control).not.toHaveAttribute("aria-expanded");
			await expect(control).toHaveAttribute("aria-controls", "list"); // The consumer's
		}

		await listbox.evaluate((el) => el.setAttribute("id", "list"));
		for (const selector of [BUTTON, INPUT])
			await expect(page.locator(selector)).toHaveAttribute("role", "combobox");
	});

	test("cleans up an input that points elsewhere, unless to another <u-listbox>", async ({
		page,
	}) => {
		const input = page.locator(INPUT);
		await mount(
			page,
			`<input type="text" id="list-input" aria-controls="list" aria-label="Filter">
			<u-listbox id="list"><ul>${COUNTRIES}</ul></u-listbox>
			<u-listbox id="other"><ul>${li("Denmark")}</ul></u-listbox>`,
		);
		await expect(input).toHaveAttribute("role", "combobox");

		await input.evaluate((el) => el.setAttribute("aria-controls", "other"));
		await input.focus(); // Set up by the other <u-listbox>
		await expect(input).toHaveAttribute("role", "combobox");
		await page
			.locator("#list label")
			.first()
			.evaluate((el: HTMLElement) => {
				el.hidden = true; // Renders the first <u-listbox>
			});
		await settled(page);
		await expect(input).toHaveAttribute("role", "combobox"); // Left alone
		await expect(input).toHaveAttribute("aria-controls", "other");

		await input.evaluate((el) => el.removeAttribute("aria-controls"));
		await page.locator("#other label").evaluate((el: HTMLElement) => {
			el.hidden = true; // Renders the other <u-listbox>
		});
		await expect(input).not.toHaveAttribute("role");
		await expect(input).not.toHaveAttribute("aria-controls");
		await expect(input).not.toHaveAttribute("autocomplete");
		await expect(input).not.toHaveAttribute("aria-autocomplete");
	});

	test("links an input by aria-controls to the id of <u-listbox>, and never writes aria-controls", async ({
		page,
	}) => {
		await mount(
			page,
			`<u-listboxcontent id="content"></u-listboxcontent>
			<input type="text" id="list-input" aria-controls="countries" aria-label="Filter">
			<u-listbox popover id="countries"><ul>${li("Norway", "checked")}${li("Sweden")}${li("Poland")}</ul></u-listbox>`,
		);
		const input = page.locator(INPUT);
		const isOpen = () =>
			page.locator("u-listbox").evaluate((el) => el.matches(":popover-open"));

		await expect(input).toHaveAttribute("role", "combobox");
		await expect(input).toHaveAttribute("aria-controls", "countries");
		await expect(page.locator("#content [role='option']")).toHaveText([
			"Norway",
		]);

		await input.focus();
		await page.keyboard.press("ArrowDown");
		expect(await isOpen()).toBe(true);

		await page.keyboard.type("swe");
		await expect(
			page.locator('#countries [role="option"]:not([hidden])'),
		).toHaveText(["Sweden"]);
		await page.keyboard.press("Escape");
		expect(await isOpen()).toBe(false);
		await expect(input).toHaveAttribute("aria-controls", "countries"); // Never written or removed
	});

	test("does not link an input unless aria-controls is exactly the id of <u-listbox>", async ({
		page,
	}) => {
		for (const controls of ["nordic", "countries other", "other countries"]) {
			await mount(
				page,
				`<input type="text" id="list-input" aria-controls="${controls}" aria-label="Filter">
				<u-listbox popover id="countries"><ul><li><strong>Nordic</strong><ul id="nordic">${COUNTRIES}</ul></li></ul></u-listbox>`,
			);
			const input = page.locator(INPUT);
			await input.focus();
			await page.keyboard.press("ArrowDown");
			await expect(input).not.toHaveAttribute("role");
			await expect(input).toHaveAttribute("aria-controls", controls);
			expect(
				await page
					.locator("u-listbox")
					.evaluate((el) => el.matches(":popover-open")),
			).toBe(false);
		}
	});

	test("lets an input after the <u-listbox> be typed in", async ({ page }) => {
		await mount(
			page,
			`<u-listbox id="list"><ul>${COUNTRIES}</ul></u-listbox><input type="text" id="list-input" aria-controls="list" aria-label="Filter">`,
		);
		await expect(page.locator(INPUT)).toHaveAttribute("role", "combobox");
		await page.locator(INPUT).pressSequentially("swe");
		await expect(page.locator(INPUT)).toHaveValue("swe");
		await expect(
			page.locator("#list [role='option']:not([hidden])"),
		).toHaveCount(1);
	});

	test("is the listbox, also with an element between it and its list", async ({
		page,
	}) => {
		await mount(
			page,
			`<main><input type="text" id="list-input" aria-controls="list" aria-label="Filter">
			<u-listbox id="list"><div id="scroll"><ul>${COUNTRIES}${group("Central", li("Germany"))}</ul></div></u-listbox></main>`,
		);
		await expect(page.locator(LIST)).toHaveAttribute("role", "listbox");
		await expect(page.locator(LIST)).toHaveAttribute("aria-label", "options");
		await expect(page.locator("#scroll")).not.toHaveAttribute("role"); // Left alone
		await expect(page.locator("#scroll > ul")).toHaveAttribute("role", "none");
		await expect(page.locator("#scroll li ul")).toHaveAttribute(
			"role",
			"group",
		);
		await page.locator(INPUT).focus();
		await page.keyboard.press("ArrowUp");
		await expectState(page, at("Germany"));
		await expectNoAxeViolations(page, "main");
	});

	test("toggles the popover from a button without popovertarget", async ({
		page,
	}) => {
		await mount(page, popover().replace(' popovertarget="list-popover"', ""));
		const button = page.locator(BUTTON);

		await button.click();
		await expectState(page, { open: true, focus: "input", ...NONE });
		await expect(button).toHaveAttribute("aria-expanded", "true");
		await button.click(); // The press outside the popover closes it, and the click does not open it again
		await settled(page);
		await expectState(page, { open: false, focus: "button", ...NONE });
		await button.click();
		await expectState(page, { open: true, focus: "input" });
		await page.keyboard.press("Escape");
		await expectState(page, { open: false });
		await button.focus();
		await page.keyboard.press("Enter");
		await expectState(page, { open: true, focus: "input" });
	});

	test("toggles the popover from a button without popovertarget by a click without a press, like from a screen reader", async ({
		page,
	}) => {
		await mount(page, popover().replace(' popovertarget="list-popover"', ""));
		const click = () => page.locator(BUTTON).dispatchEvent("click"); // No pointer events, so no light dismiss

		await click();
		await expectState(page, { open: true, focus: "input" });
		await click();
		await expectState(page, { open: false, focus: "button", ...NONE });
		await click();
		await expectState(page, { open: true, focus: "input" });
	});

	test("never opens or closes a popover around it without a control outside, as it belongs to the consumer", async ({
		page,
	}) => {
		await mount(
			page,
			`<div id="list-popover" popover>
				<u-listbox id="list" aria-label="Country"><ul>${li("Norway", "", "radio")}${li("Sweden", "", "radio")}</ul></u-listbox>
				<input id="list-after" aria-label="After">
			</div>`,
		);
		const isOpen = () =>
			page.locator(POPOVER_DIV).evaluate((el) => el.matches(":popover-open"));
		await page
			.locator(POPOVER_DIV)
			.evaluate((el: HTMLElement) => el.showPopover());
		await page.locator(LIST).focus();
		await expectState(page, { ...at("Norway") }); // A listbox of its own, like without popover
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("Enter"); // Picking a radio closes only a popover of its own
		await expectState(page, { checked: ["Sweden"] });
		expect(await isOpen()).toBe(true);
		await page.locator("#list-after").focus(); // Focus leaving closes only a popover of its own
		await settled(page);
		expect(await isOpen()).toBe(true);
		await page.keyboard.press("Escape"); // Light dismiss of the browser still closes it
		expect(await isOpen()).toBe(false);
	});

	test("makes a button without a popover around the owner, always expanded", async ({
		page,
	}) => {
		await mount(
			page,
			`<button type="button" id="list-button" aria-controls="list">Choose</button>
			<u-listbox id="list"><ul>${COUNTRIES}</ul></u-listbox>`,
		);
		const button = page.locator(BUTTON);

		await expect(button).toHaveAttribute("role", "combobox");
		await expect(button).toHaveAttribute("aria-expanded", "true");
		await expect(page.locator(LIST)).not.toHaveAttribute("tabindex"); // The button is the tab stop
		await button.focus();
		await expectState(page, { open: true, ...at("Norway") });
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("Enter");
		await expectState(page, { checked: ["Sweden"], ...at("Sweden") });
		await button.click(); // Nothing to open or close
		await expectState(page, { open: true, focus: "button" });
	});

	test("opens from a button next to an input outside the popover, and moves focus to the input", async ({
		page,
	}) => {
		await mount(
			page,
			`<button type="button" id="list-button" popovertarget="list" aria-controls="list" aria-label="Show all">▾</button>
			<input type="text" id="list-input" aria-controls="list" aria-label="Filter">
			<u-listbox popover id="list"><ul>${COUNTRIES}</ul></u-listbox>
			<input id="list-after" aria-label="After">`,
		);
		await expect(page.locator(BUTTON)).toHaveAttribute("role", "combobox");
		await page.locator(BUTTON).click();
		await expectState(page, { open: true, focus: "input", ...NONE });
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("Enter");
		await expectState(page, { open: true, checked: ["Norway"] });
		await page.keyboard.press("Escape"); // Back to the input first, as an option is active
		await page.keyboard.press("Escape");
		await expectState(page, { open: false, focus: "input" });
		await page.keyboard.type("swe");
		await expectState(page, { open: true, value: "swe", shown: ["Sweden"] }); // Opened by the text, and never emptied, as the input is outside
		await page.locator(BUTTON).focus();
		await page.keyboard.press("ArrowUp");
		await expectState(page, {
			open: true,
			focus: "input",
			...at("Sweden"),
		});
	});

	test("submits from an input outside the popover, but never from the button next to it", async ({
		page,
	}) => {
		await mount(
			page,
			`<form>
				<button type="button" id="list-button" popovertarget="list" aria-controls="list" aria-label="Show all">▾</button>
				<input type="text" id="list-input" aria-controls="list" aria-label="Filter">
				<u-listbox popover id="list"><ul>${COUNTRIES}</ul></u-listbox>
			</form>`,
		);
		await page.evaluate(() => {
			document.body.dataset.submits = "0";
			document.addEventListener("submit", (event) => {
				event.preventDefault();
				document.body.dataset.submits = `${Number(document.body.dataset.submits) + 1}`;
			});
		});
		const submits = () => page.locator("body").getAttribute("data-submits");
		await page.locator(BUTTON).focus();
		await page.keyboard.press("Enter");
		await expectState(page, { open: true, focus: "input", ...at("Norway") }); // Opens on an option, and moves focus to the input
		expect(await submits()).toBe("0");
		await page.keyboard.press("Escape"); // Back to the input, with no option active
		await expectState(page, { open: true, focus: "input", ...NONE });
		await page.keyboard.press("Enter");
		await expectState(page, { open: false, focus: "input" });
		expect(await submits()).toBe("1");
	});

	test("closes on Escape without closing a modal dialog around it", async ({
		page,
	}) => {
		await mount(page, `<dialog id="dialog">${popover()}</dialog>`);
		const dialog = page.locator("#dialog");
		await dialog.evaluate((el: HTMLDialogElement) => el.showModal());

		await enter(page, POPOVER_INPUT);
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("Escape"); // Back to the input first, as an option is active
		await expectState(page, { open: true, focus: "input", ...NONE });
		await expect(dialog).toHaveJSProperty("open", true);
		await page.keyboard.press("Escape");
		await expectState(page, { open: false, focus: "button", ...NONE });
		await settled(page);
		await expect(dialog).toHaveJSProperty("open", true);
		await page.keyboard.press("Escape"); // Closed, so the key is left to the dialog
		await expect(dialog).toHaveJSProperty("open", false);
	});

	test("moves focus to the input when the popover opens, also with autofocus on another element inside", async ({
		page,
	}) => {
		const inner = `<button type="button" id="list-inner" autofocus>Inner</button>`;
		await mount(page, popover().replace("<u-listbox", `${inner}<u-listbox`));
		await page.locator(BUTTON).click();
		await expectState(page, { open: true, focus: "input", ...NONE });
	});

	test("returns focus to the button after a press on an element inside it", async ({
		page,
	}) => {
		await mount(
			page,
			popover().replace("Choose", `<span id="inner">Choose</span>`),
		);
		await page.locator("#inner").click();
		await expectState(page, { open: true, focus: "input" });
		await page.keyboard.press("Escape");
		await expectState(page, { open: false, focus: "button" }); // Also in Safari, which does not focus a button on a press
	});

	test("names itself by --sr-label, unless the consumer has named it", async ({
		page,
	}) => {
		const list = page.locator(LIST);
		const label = (id: string, text: string) =>
			`<label for="list-${id}">${text}</label>`;
		const names: [string, string | null][] = [
			[popover(), "options"], // Not "Filter" or "Choose" from the controls, which name themselves
			[`${label("input", "Search")}${popover()}`, "options"], // Not the <label> of a control either
			[popover().replace(/<button.*?<\/button>/, ""), "options"], // Also with only an input
			[
				`<style>u-listbox { --sr-label: "Countries" }</style>${popover()}`,
				"Countries",
			], // Translated
			[`<u-listbox id="list"><ul>${COUNTRIES}</ul></u-listbox>`, "options"], // Also without a control, as a listbox always needs a name
			[popover(COUNTRIES, `aria-label="Countries"`), "Countries"], // Named by the consumer
			[
				`<span id="name">Countries</span>${popover(COUNTRIES, `aria-labelledby="name"`)}`,
				null, // Already named by aria-labelledby
			],
		];

		for (const [html, name] of names) {
			await mount(page, html);
			await expect(list).toHaveAttribute("role", "listbox");
			if (name === null) await expect(list).not.toHaveAttribute("aria-label");
			else await expect(list).toHaveAttribute("aria-label", name);
		}
		await enter(page, POPOVER_INPUT);
		await page.keyboard.press("o"); // Renders
		await expectState(page, { shown: ["Norway", "Poland"] });
		await expect(list).not.toHaveAttribute("aria-label"); // Still left alone
	});

	test("does not throw on typeahead with a clock near zero", async ({
		page,
	}) => {
		const errors: string[] = [];
		page.on("pageerror", (error) => errors.push(error.message));
		await page.clock.install({ time: 100 }); // Like fake timers in the tests of a consumer
		await page.goto("test.html");
		await mount(page, `<u-listbox id="list"><ul>${COUNTRIES}</ul></u-listbox>`);

		await enter(page, INLINE);
		await expectState(page, at("Norway"));
		await page.keyboard.press("s");
		await expectState(page, at("Sweden"));
		expect(errors).toEqual([]);
	});

	test("closes when Tab moves focus on after a press ended by a context menu", async ({
		page,
	}) => {
		await mount(page, popover());
		await enter(page, POPOVER_INPUT);
		await page.evaluate(() => {
			const init = { bubbles: true, cancelable: true, button: 2 };
			document.dispatchEvent(
				new PointerEvent("pointerdown", { ...init, pointerType: "mouse" }),
			);
			document.dispatchEvent(new MouseEvent("contextmenu", init)); // Without pointerup, as the native menu swallows it on macOS
		});
		await page.keyboard.press("Tab");
		await expectState(page, { open: false, focus: "after", ...NONE });
	});

	test("leaves a button inside the popover to close it", async ({ page }) => {
		const close = `<button type="button" id="list-close" popovertarget="list-popover" popovertargetaction="hide">Close</button>`;
		await mount(page, popover().replace("<u-listbox", `${close}<u-listbox`));
		const button = page.locator("#list-close");

		await enter(page, POPOVER_INPUT);
		await page.keyboard.press("ArrowDown");
		await expectState(page, at("Norway"));
		await expect(button).not.toHaveAttribute("role"); // Only the button opening the popover is a combobox
		await button.focus(); // Enter now presses the button, so no option shows as active
		await expectState(page, { open: true, focus: "close", ...NONE });
		await page.keyboard.press("Enter");
		await expectState(page, {
			open: false,
			focus: "button",
			checked: [], // Nothing picked
			...NONE,
		});
	});

	test("names nested groups by their titles, and shows every group around a hit", async ({
		page,
	}) => {
		const inner = group("Inner", `${li("Bavaria")}${li("Saxony")}`);
		const tree = `
			${li("Norway")}
			${group("Central", `${li("Germany")}${inner}${li("Poland")}`)}
			${li("Finland")}
			${group("South", li("Italy"))}
			${li("Iceland")}`;
		await mount(
			page,
			`<input type="text" id="list-input" aria-controls="list" aria-label="Filter">
			<u-listbox id="list"><ul>${tree}</ul></u-listbox>`,
		);
		const shape = () =>
			page.evaluate(() => {
				const name = (el: Element) =>
					document.getElementById(el.getAttribute("aria-labelledby") || "")
						?.textContent;
				const all = (selector: string) =>
					Array.from(document.querySelectorAll(`#list > ul ${selector}`));
				return {
					groups: all("ul").map((el) => `${el.role}:${name(el)}`),
					titles: all("strong").map((el) => el.getAttribute("aria-hidden")),
					hidden: all("li[hidden]").map(
						(el) => el.firstElementChild?.textContent,
					),
				};
			});
		const groups = ["group:Central", "group:Inner", "group:South"];
		const titles = ["true", "true", "true"];

		await expect(page.locator(LIST)).toHaveAttribute("role", "listbox");
		await expectState(page, {
			shown: [
				"Norway",
				"Germany",
				"Bavaria",
				"Saxony",
				"Poland",
				"Finland",
				"Italy",
				"Iceland",
			],
		});
		expect(await shape()).toEqual({ groups, titles, hidden: [] });

		await page.locator(INPUT).fill("ax");
		await expectState(page, { shown: ["Saxony"] });
		expect(await shape()).toEqual({
			groups,
			titles,
			hidden: [
				"Norway",
				"Germany",
				"Bavaria",
				"Poland",
				"Finland",
				"South",
				"Italy",
				"Iceland",
			], // Not Central and Inner, which are both around Saxony
		});
		await page.locator(INPUT).fill("ic"); // An option after the groups
		await expectState(page, { shown: ["Iceland"] });
		await page.locator(INPUT).fill("");
		expect((await shape()).hidden).toEqual([]);

		await page.locator(`${LIST} > ul`).evaluate((el) => {
			el.insertAdjacentHTML(
				"afterbegin",
				`<li><label><input type="checkbox" value="Denmark">Denmark</label></li>`,
			);
		});
		await expect(option(page, "Denmark")).toHaveAttribute("aria-selected");
		await expect(page.locator(`${LIST} > ul`)).toHaveAttribute("role", "none"); // Still the outer list, with a new first item
		expect((await shape()).groups).toEqual(groups);
	});

	for (const [where, wrap] of [
		["", (html: string) => html],
		[
			", also in a <li> of the consumer",
			(html: string) => `<ul><li>${html}</li></ul>`,
		],
	] as const) {
		test(`filters by its input, and never by an input in an option${where}`, async ({
			page,
		}) => {
			const hidden = `<input type="hidden" name="list" value="0">`; // Rendered next to each checkbox by i.e. Rails
			const options = COUNTRIES.replace(/<label>/g, `<label>${hidden}`);
			const filters = () =>
				page.evaluate(() =>
					Array.from(
						document.querySelectorAll('[role="combobox"]'),
						(el) => el.id,
					),
				);

			await mount(
				page,
				wrap(
					`<u-listbox id="list"><ul>${options}</ul></u-listbox><input type="text" id="list-input" aria-controls="list" aria-label="Filter">`,
				),
			);
			await expect(page.locator(INPUT)).toHaveAttribute("role", "combobox");
			expect(await filters()).toEqual(["list-input"]); // Not the inputs in the options, even when first
			await page.locator(INPUT).fill("e");
			await expect(
				page.locator("#list [role='option']:not([hidden])"),
			).toHaveCount(1);

			await page.locator(`${LIST} label:visible`).click({ force: true }); // Picks by the checkbox, and not by the hidden input before it
			await expectState(page, { checked: ["Sweden"], selected: ["Sweden"] });
		});
	}

	test("selects with checked written by script, also with a value that is not a boolean, and leaves inputs outside alone", async ({
		page,
	}) => {
		await mount(
			page,
			`<input type="checkbox" id="outside" aria-label="Outside">
			<ul role="listbox" aria-label="Other"><li role="option" id="foreign"><input type="checkbox" id="foreign-input" aria-label="Foreign"></li></ul>
			<u-listbox id="list"><ul>${COUNTRIES}</ul></u-listbox>`,
		);
		await expect(option(page, "Sweden")).toHaveAttribute(
			"aria-selected",
			"false",
		);
		// Read in the same task as the write, as a framework can write checked without an event or a mutation
		const synced = await page.evaluate(() => {
			const outside = document.getElementById("outside") as HTMLInputElement;
			const foreign = document.getElementById(
				"foreign-input",
			) as HTMLInputElement;
			const inputs = document.querySelectorAll<HTMLInputElement>("#list input");
			const selected = () =>
				Array.from(inputs, (el) => el.closest("li")?.ariaSelected);

			outside.checked = true;
			foreign.checked = true; // In a <li role="option"> of another listbox
			inputs[1].checked = true;
			const on = selected();
			inputs[1].checked = false;
			const off = selected();
			const loose = [1, 0, "yes", ""].map((value) => {
				(inputs[0] as { checked: unknown }).checked = value; // As written by i.e. a template binding
				return selected()[0];
			});
			return {
				outside: outside.checked,
				foreign: foreign.closest("li")?.getAttribute("aria-selected"),
				on,
				off,
				loose,
			};
		});

		expect(synced).toEqual({
			outside: true,
			foreign: null,
			on: ["false", "true", "false"],
			off: ["false", "false", "false"],
			loose: ["true", "false", "true", "false"],
		});
	});

	test("does not patch checked again when the package is loaded twice", async ({
		page,
	}) => {
		await mount(page, `<u-listbox id="list"><ul>${COUNTRIES}</ul></u-listbox>`);
		const same = await page.evaluate(async () => {
			const setter = () =>
				Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "checked")
					?.set;
			const before = setter();
			await import("/packages/u-listbox/u-listbox.ts?version=2" as string); // Vite serves a URL with a query as its own module instance
			return before === setter();
		});

		expect(same).toBe(true);
		await enter(page, INLINE);
		await page.keyboard.press("Enter");
		await expectState(page, { checked: ["Norway"], selected: ["Norway"] });
	});

	test("follows a pick the consumer takes back by writing checked past the patched setter", async ({
		page,
	}) => {
		await page.route("**/late.html", (route) =>
			route.fulfill({
				contentType: "text/html",
				body: "<!DOCTYPE html><html lang=en><body></body></html>",
			}),
		);
		await page.goto("late.html"); // A page without the package, to load it after the checkbox is rendered
		await mount(page, `<u-listbox id="list"><ul>${COUNTRIES}</ul></u-listbox>`);
		await page.evaluate(async () => {
			const proto = HTMLInputElement.prototype;
			const input = document.querySelector("#list input") as HTMLInputElement;
			const native = Object.getOwnPropertyDescriptor(proto, "checked");
			Object.defineProperty(input, "checked", {
				configurable: true,
				get: () => native?.get?.call(input),
				set: (value) => native?.set?.call(input, value),
			}); // As React tracks a controlled checkbox: with the setter as it was when the checkbox was rendered
			document.addEventListener("change", () => {
				input.checked = false; // As state not accepting the pick
			});
			await import("/packages/u-listbox/u-listbox.ts" as string);
		});

		await option(page, "Norway").click();
		await expect(page.locator("#list input").first()).not.toBeChecked();
		await expect(option(page, "Norway")).toHaveAttribute(
			"aria-selected",
			"false",
		);
	});

	// A <label> written over several lines, as formatters write it
	const MULTILINE = `
		<li><label>
			<input type="checkbox" name="list" value="Norway">
			<strong>Norway</strong>
			<span>Europe</span>
		</label></li>
		${li("New York")}`;

	test("filters on the text as it reads, with a line break and the spaces around it as one space", async ({
		page,
	}) => {
		await mount(page, popover(MULTILINE).replace(" popover>", ">"));
		const input = page.locator(INPUT);

		await input.fill("norway europe");
		await expectState(page, { shown: ["Norway\n\t\t\tEurope"] });
		await input.fill("  NORWAY europe "); // Spaces around what is typed are ignored
		await expectState(page, { shown: ["Norway\n\t\t\tEurope"] });
		await input.fill("norway  europe"); // Spaces inside are matched as typed
		await expectState(page, { shown: [] });
		await input.fill("y e");
		await expectState(page, { shown: ["Norway\n\t\t\tEurope"] }); // Not "New York", which has no "y e"
		await input.fill("w y");
		await expectState(page, { shown: ["New York"] });
	});

	test("moves by typeahead on the text as it reads", async ({ page }) => {
		await mount(
			page,
			`<u-listbox id="list" aria-label="Places"><ul>${li("New York")}${MULTILINE}</ul></u-listbox>`,
		);
		const pause = await fixTime(page);
		await enter(page, INLINE);
		await expectState(page, at("New York"));

		await page.keyboard.type("norway e");
		await expectState(page, at("Norway\n\t\t\tEurope"));
		await pause();
		await page.keyboard.type("new y");
		await expectState(page, at("New York"));
	});

	test.describe("highlight", () => {
		test.beforeEach(async ({ page }) => {
			const supported = await page.evaluate(
				() => !!window.Highlight && !!window.CSS?.highlights,
			);
			test.skip(!supported, "Needs the CSS Custom Highlight API");
		});

		test("highlights across a line break counted as one space", async ({
			page,
		}) => {
			await mount(page, popover(`${MULTILINE}${li("İ Norway")}`));
			const input = page.locator(INPUT);

			await enter(page, POPOVER_INPUT);
			await input.fill("norway europe");
			await expect.poll(() => matches(page)).toEqual(["Norway\n\t\t\tEurope"]); // The line break and the spaces around it, as it is shown as one space
			await input.fill("norway");
			await expect.poll(() => matches(page)).toEqual(["Norway", "Norway"]); // Not shifted in "İ Norway", where "İ" is 2 characters when lowercase
			await input.fill("way");
			await expect.poll(() => matches(page)).toEqual(["way", "way"]);
		});

		test("highlights what is typed, in the options that are showing", async ({
			page,
		}) => {
			const options = `
				<li><label><input type="radio" name="list" value="no"><b>Nor</b>way</label></li>
				${li("Banana", "", "radio")}
				${li("Sweden", "", "radio")}`;
			await mount(page, popover(options));
			const input = page.locator(INPUT);

			await enter(page, POPOVER_INPUT);
			expect(await matches(page)).toEqual([]);
			await input.fill("an");
			await expect.poll(() => matches(page)).toEqual(["an", "an"]); // Every occurrence in Banana
			await input.fill("ORW");
			await expect.poll(() => matches(page)).toEqual(["orw"]); // Across elements, and as written in the option
			await input.fill("x");
			await expect.poll(() => matches(page)).toEqual([]);
			await input.fill("swe");
			await expect.poll(() => matches(page)).toEqual(["Swe"]);
			await input.fill("");
			await expect.poll(() => matches(page)).toEqual([]);

			// Also when the consumer does the filtering, and only in the options it shows
			await page
				.locator(LISTBOX)
				.evaluate((el) => el.setAttribute("data-nofilter", ""));
			await option(page, "Banana").evaluate((el: HTMLElement) => {
				el.hidden = true;
			});
			await input.fill("an");
			await expectState(page, { shown: ["Norway", "Sweden"] });
			expect(await matches(page)).toEqual([]);
			await input.fill("e");
			await expect.poll(() => matches(page)).toEqual(["e", "e"]); // Both in Sweden

			// And removed with the listbox
			await page.locator(LISTBOX).evaluate((el) => el.remove());
			expect(await matches(page)).toEqual([]);
		});

		test("highlights in each option, but not across options or in the title of a group", async ({
			page,
		}) => {
			// Without whitespace between the options, as rendered by a framework
			const options = `${li("Norway")}${li("Sweden")}${group("Central <i>Eur</i>ope", li("Germany"))}`;
			await mount(page, popover(options, "data-nofilter"));
			const input = page.locator(INPUT);

			await enter(page, POPOVER_INPUT);
			await input.fill("ys");
			await settled(page);
			expect(await matches(page)).toEqual([]); // Not from Norway into Sweden
			await input.fill("rop");
			await settled(page);
			expect(await matches(page)).toEqual([]); // Not in the title of a group
			await input.fill("e");
			await expect.poll(() => matches(page)).toEqual(["e", "e", "e"]); // Twice in Sweden and once in Germany
		});

		test("highlights where the text is, also after a character that is longer when lowercase", async ({
			page,
		}) => {
			await mount(
				page,
				popover(`${li("İstanbul Norway")}${li("İzmir")}${li("İ ΟΔΟΣ")}`),
			);
			const input = page.locator(INPUT);

			await enter(page, POPOVER_INPUT);
			await input.fill("nor");
			await expect.poll(() => matches(page)).toEqual(["Nor"]); // Not shifted by "İ", which is 2 characters when lowercase
			await input.fill("i");
			await expect.poll(() => matches(page)).toEqual(["İ", "İ", "i", "İ"]); // The whole character, and the "i" in İzmir
			await input.fill("οδος");
			await expect.poll(() => matches(page)).toEqual(["ΟΔΟΣ"]); // "Σ" is "ς" at the end of a word when the text is lowercased as a whole
		});

		test("skips highlighting when more than 100 places match", async ({
			page,
		}) => {
			const items = (count: number) =>
				Array.from({ length: count }, (_, index) => li(`Item ${index}`)).join(
					"",
				);
			await mount(page, popover(items(101)));
			const input = page.locator(INPUT);

			await enter(page, POPOVER_INPUT);
			await input.fill("item");
			await settled(page);
			expect(await matches(page)).toEqual([]);
			await option(page, "Item 0").evaluate((el) => el.remove());
			await expect.poll(() => matches(page)).toHaveLength(100);
		});
	});
});
