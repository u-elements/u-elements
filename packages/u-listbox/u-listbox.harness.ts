/**
 * Harness config for the u-listbox framework test pages (frameworks/<name>/test.html?component=u-listbox).
 *
 * Each framework page renders <u-listbox> from a HarnessConfig using its own idioms (options keyed from state,
 * checked and the filter value bound to state, framework event handlers), see packages/harness.ts for the
 * window.harness contract the shared Playwright suite (u-listbox.suite.ts) drives.
 *
 * Every page renders the same markup, where the parts in brackets depend on the config:
 *
 * <form id="{id}-form">
 *   [<label for="{id}-button or {id}-input">]
 *   [<u-listboxcontent id="{id}-content">]             content, without button, directly before the outside input
 *   [<input id="{id}-input" list="{id}">]              input: "outside"
 *   [<u-listboxcontent id="{id}-content">]             content, with button, directly before it
 *   [<button id="{id}-button" popovertarget="{id}">    button, with the text "Choose", or with placeholder:
 *     [<u-listboxcontent id="{id}-placeholder">{placeholder}</u-listboxcontent>]
 *   </button>]
 *   <u-listbox id="{id}" [popover]>
 *     [<input id="{id}-input">]                        input: "inside"
 *     <ul><li><label><input type="checkbox|radio">Text</label></li> or <li><a>Text</a></li></ul>
 *     [<button id="{id}-reset" type="reset">]          reset, after the list
 *   </u-listbox>
 *   <input id="{id}-after">
 *   <button type="submit">
 * </form>
 *
 * Top level must stay free of DOM access, as the suite imports the presets in Node.
 */

import { defined, log } from "../harness";

export type Type = "checkbox" | "radio" | "link";
export type Option = {
	key: string; // Framework key, and the value of the checkbox or radio, or the hash of the link
	text: string;
	group?: string; // Title of the group the option is rendered in. Options of a group must follow each other
	disabled?: boolean; // On the checkbox or radio
	hidden?: boolean; // On the label or link
};
export type Group = { key: string; title: string; options: Option[] };

export type HarnessConfig = {
	id: string; // Id of <u-listbox>, and prefix of the ids of the other parts
	type: Type;
	options: Option[];
	checked: string[]; // Keys of the checked options
	controlled: boolean; // true: checked is rendered from state, which the change handler writes. false: only the initial state is rendered
	preventClick: boolean; // The click handler of a checkbox or radio calls preventDefault
	popover: boolean; // popover on <u-listbox>
	button: boolean; // Render a <button popovertarget>
	input: "inside" | "outside" | null; // Render a filter input inside <u-listbox>, or before it with list pointing to it
	inputKey: number; // Change to force the framework to re-create the input
	value: string; // Bound value of the filter input
	nofilter: boolean; // data-nofilter on <u-listbox>
	replaceOptionsOnInput: Option[] | null; // Consumer pattern: replace the options from the input handler
	reset: boolean; // Render a <button type="reset"> inside <u-listbox>, after the list
	content: boolean; // Render a <u-listboxcontent> directly before the button, otherwise before the outside input
	placeholder: string | null; // Render a <u-listboxcontent> inside the button, with this text as the content of the consumer
	rewrite: number; // Bump to re-render with unchanged values
	ssr: boolean; // Render the markup the docs recommend for hydration, where the framework needs any. Only read by the server rendered pages, see u-listbox.ssr.ts
	mounted: boolean;
};
export type HarnessPatch = Partial<HarnessConfig>;

export const OPTIONS: Option[] = [
	{ key: "no", text: "Norway" },
	{ key: "se", text: "Sweden" },
	{ key: "de", text: "Germany", group: "Central Europe" },
	{ key: "pl", text: "Poland", group: "Central Europe" },
];

// Several options starting with the same characters, and with a space, for typeahead
export const PLACES: Option[] = [
	"Norway",
	"Sweden",
	"Switzerland",
	"Germany",
	"New York",
	"New Zealand",
	"Spain",
].map((text) => ({ key: text, text }));

export const DEFAULTS: HarnessConfig = {
	id: "list",
	type: "checkbox",
	options: OPTIONS,
	checked: [],
	controlled: true,
	preventClick: false,
	popover: false,
	button: false,
	input: null,
	inputKey: 0,
	value: "",
	nofilter: false,
	replaceOptionsOnInput: null,
	reset: false,
	content: false,
	placeholder: null,
	rewrite: 0,
	ssr: false,
	mounted: false,
};

// The config of a server rendered page (frameworks/<name>/ssr.u-listbox.*), read from its url by both the server and the browser, see ./u-listbox.ssr.ts
export const ssrConfig = (url: string): HarnessConfig => ({
	...DEFAULTS,
	mounted: true,
	...JSON.parse(
		new URL(url, "http://localhost").searchParams.get("cfg") || "{}",
	),
});

// The ways to compose a <u-listbox>, and which element then is the owner: the one with focus while picking
export type Owner = "input" | "button" | "list";
export type Setup = { name: string; owner: Owner; cfg: HarnessPatch };

export const POPOVER_INPUT: Setup = {
	name: "popover with button and input",
	owner: "input",
	cfg: { popover: true, button: true, input: "inside" },
};
export const POPOVER: Setup = {
	name: "popover with button",
	owner: "button",
	cfg: { popover: true, button: true },
};
export const INLINE_INPUT: Setup = {
	name: "inline with input",
	owner: "input",
	cfg: { input: "inside" },
};
export const INLINE: Setup = { name: "inline", owner: "list", cfg: {} };
export const OUTSIDE_INPUT: Setup = {
	name: "popover with outside input",
	owner: "input",
	cfg: { popover: true, input: "outside" },
};
export const SETUPS = [
	POPOVER_INPUT,
	POPOVER,
	INLINE_INPUT,
	INLINE,
	OUTSIDE_INPUT,
];

// The ways to hide an option
export const HIDES: { name: string; type: Type; patch: Partial<Option> }[] = [
	{ name: "disabled input", type: "checkbox", patch: { disabled: true } },
	{ name: "hidden label", type: "checkbox", patch: { hidden: true } },
	{ name: "hidden link", type: "link", patch: { hidden: true } },
];

export const ids = ({ id }: Pick<HarnessConfig, "id">) => ({
	after: `${id}-after`,
	button: `${id}-button`,
	content: `${id}-content`,
	form: `${id}-form`,
	input: `${id}-input`,
	placeholder: `${id}-placeholder`,
	reset: `${id}-reset`,
});

// What the <label> points to: the button, otherwise an outside input, or null when it is not rendered, as an inside input is named by aria-label
export const labelFor = (cfg: HarnessConfig) => {
	if (cfg.button) return ids(cfg).button;
	return cfg.input === "outside" ? ids(cfg).input : null;
};

// Where the <u-listboxcontent> before a control is rendered: directly before the button, otherwise before the outside input, otherwise not at all
export const contentBefore = (cfg: HarnessConfig) => {
	if (!cfg.content) return null;
	if (cfg.button) return "button";
	return cfg.input === "outside" ? "input" : null;
};

// Attributes for <u-listbox>. null removes the attribute in every framework
export const listboxAttrs = (cfg: HarnessConfig) => ({
	id: cfg.id,
	popover: cfg.popover ? "auto" : null,
	"data-nofilter": cfg.nofilter ? "" : null,
	"data-rewrite": `${cfg.rewrite}`,
});

// Attributes for the filter input, only present when set. An inside input has no <label>, so it is named by aria-label
export const inputAttrs = (cfg: HarnessConfig) =>
	defined({
		id: ids(cfg).input,
		type: "text" as const, // Not search, as Chromium and Firefox empty a search input on Escape
		list: cfg.input === "outside" ? cfg.id : undefined,
		"aria-label": cfg.input === "inside" ? "Filter" : undefined,
	});

export const isChecked = (cfg: HarnessConfig, option: Option) =>
	cfg.checked.includes(option.key);

// The options as the nodes of the outer list: an option, or a group of the options following each other with the same title
export const tree = (options: Option[]) => {
	const nodes: (Option | Group)[] = [];
	for (const option of options) {
		const last = nodes[nodes.length - 1];
		if (!option.group) nodes.push(option);
		else if (last && "title" in last && last.title === option.group)
			last.options.push(option);
		else
			nodes.push({
				key: `group-${option.group}`,
				title: option.group,
				options: [option],
			});
	}
	return nodes;
};
export const isGroup = (node: Option | Group): node is Group => "title" in node;

// Controlled mode: derive the next checked keys from the change event of a checkbox or radio
export const handleChange = (
	event: Event,
	cfg: HarnessConfig,
	setChecked: (checked: string[]) => void,
) => {
	log("change", event);
	if (!cfg.controlled) return; // Uncontrolled
	const { checked, value } = event.target as HTMLInputElement;
	const rest = cfg.checked.filter((key) => key !== value);
	if (cfg.type === "radio") setChecked(checked ? [value] : []);
	else setChecked(checked ? [...rest, value] : rest);
};

export const handleClick = (event: Event, cfg: HarnessConfig) => {
	log("click", event);
	if (cfg.preventClick) event.preventDefault(); // The consumer rejects the pick
};

export const handleInput = (
	event: Event,
	cfg: HarnessConfig,
	patch: (patch: HarnessPatch) => void,
) => {
	log("input", event);
	const { value } = event.target as HTMLInputElement;
	patch(
		cfg.replaceOptionsOnInput
			? { value, options: cfg.replaceOptionsOnInput }
			: { value },
	);
};

// A reset does not dispatch change, so controlled state must follow the form itself
export const handleReset = (
	event: Event,
	cfg: HarnessConfig,
	patch: (patch: HarnessPatch) => void,
) => {
	log("reset", event);
	if (cfg.controlled) patch({ checked: [], value: "" });
};

export const handleSubmit = (event: Event) => {
	event.preventDefault();
	log("submit", event);
};
