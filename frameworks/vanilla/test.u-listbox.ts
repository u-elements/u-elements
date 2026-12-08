// Vanilla harness page for the shared u-listbox suite (packages/u-listbox/u-listbox.suite.ts),
// see ./harness.ts for how the DOM is patched in place like a framework would.
import "../../packages/u-listbox/u-listbox";
import {
	contentBefore,
	DEFAULTS,
	type Group,
	type HarnessConfig,
	handleChange,
	handleClick,
	handleInput,
	handleReset,
	handleSubmit,
	ids,
	inputAttrs,
	isChecked,
	isGroup,
	labelFor,
	listboxAttrs,
	type Option,
	tree,
} from "../../packages/u-listbox/u-listbox.harness";
import {
	create,
	type Instance,
	mountHarness,
	type Patch,
	reconcile,
	setAttr,
} from "./harness";

type State = {
	form: HTMLFormElement | null;
	listbox: HTMLElement | null;
	list: HTMLElement | null;
	input: HTMLInputElement | null;
	inputKey: number;
	patch: Patch<HarnessConfig>;
};
type Inst = Instance<HarnessConfig, State>;

const keys = new WeakMap<Element, string>(); // Options have no id, so keys can not be read back from the DOM
const keyed = (parent: Element) =>
	new Map([...parent.children].map((el) => [keys.get(el) || "", el]));

const syncOption = (inst: Inst, option: Option, el?: Element) => {
	const { cfg } = inst;
	const li = el || create("li");
	keys.set(li, option.key);

	if (cfg.type === "link") {
		const link = (li.firstElementChild ||
			li.appendChild(create("a"))) as HTMLAnchorElement;
		setAttr(link, "href", `#${option.key}`);
		if (link.hidden !== !!option.hidden) link.hidden = !!option.hidden;
		if (link.textContent !== option.text) link.textContent = option.text;
		return li;
	}

	let input = li.querySelector("input");
	if (!input) {
		const label = li.appendChild(create("label"));
		input = create("input", {
			type: cfg.type,
			name: cfg.id,
			value: option.key,
			checked: isChecked(cfg, option) ? "" : null, // The initial state, as a HTML attribute
		}) as HTMLInputElement;
		input.addEventListener("change", (event) =>
			handleChange(event, inst.cfg, (checked) => inst.patch({ checked })),
		);
		input.addEventListener("click", (event) => handleClick(event, inst.cfg));
		label.append(input, document.createTextNode(""));
	}
	const text = input.nextSibling as Text;
	const checked = isChecked(cfg, option);
	const label = input.parentElement as HTMLLabelElement;
	if (label.hidden !== !!option.hidden) label.hidden = !!option.hidden;
	if (input.disabled !== !!option.disabled) input.disabled = !!option.disabled;
	if (cfg.controlled && input.checked !== checked) input.checked = checked; // Through the property, like frameworks write it
	if (text.data !== option.text) text.data = option.text;
	return li;
};

const syncGroup = (inst: Inst, group: Group, el?: Element) => {
	const li = el || create("li");
	keys.set(li, group.key);
	if (!el) li.append(create("strong"), create("ul"));
	const [title, list] = li.children;
	if (title.textContent !== group.title) title.textContent = group.title;
	reconcile(
		list,
		keyed(list),
		group.options,
		(option) => option.key,
		(option, el) => syncOption(inst, option, el),
	);
	return li;
};

const syncOptions = (inst: Inst) => {
	const { cfg, list } = inst;
	if (!list) return;
	reconcile(
		list,
		keyed(list),
		tree(cfg.options),
		(node) => node.key,
		(node, el) =>
			isGroup(node) ? syncGroup(inst, node, el) : syncOption(inst, node, el),
	);
};

const syncAttrs = ({ cfg, listbox }: Inst) => {
	if (!listbox) return;
	for (const [name, value] of Object.entries(listboxAttrs(cfg)))
		setAttr(listbox, name, value);
};

// The label, input, clear button, button and reset button are created, moved and removed as the config asks for them
const syncControls = (inst: Inst) => {
	const { cfg, form, listbox, list } = inst;
	if (!form || !listbox || !list) return;
	const id = ids(cfg);
	const find = (selector: string) => form.querySelector(selector);

	let button = find(`#${id.button}`);
	if (cfg.button && !button) {
		button = create(
			"button",
			{ id: id.button, type: "button", popovertarget: cfg.id },
			"Choose",
		);
		form.insertBefore(button, listbox);
	} else if (!cfg.button) button?.remove();

	const inside = inst.input?.parentElement === listbox;
	if (
		inst.input &&
		(inst.inputKey !== cfg.inputKey ||
			!cfg.input ||
			inside !== (cfg.input === "inside"))
	) {
		inst.input.remove(); // Re-created like a keyed input
		inst.input = null;
	}
	inst.inputKey = cfg.inputKey;
	if (cfg.input && !inst.input) {
		const input = create("input") as HTMLInputElement;
		input.addEventListener("input", (event) =>
			handleInput(event, inst.cfg, inst.patch),
		);
		if (cfg.input === "inside") listbox.prepend(input);
		else form.insertBefore(input, find(`#${id.button}`) || listbox);
		inst.input = input;
	}
	if (inst.input) {
		for (const [name, value] of Object.entries(inputAttrs(cfg)))
			setAttr(inst.input, name, value);
		if (inst.input.value !== cfg.value) inst.input.value = cfg.value;
	}

	// The clear button directly after the input, moved back when the input is created again somewhere else
	const clear = find(`#${id.clear}`);
	if (!cfg.clear || !inst.input) clear?.remove();
	else if (inst.input.nextElementSibling !== clear || !clear)
		inst.input.after(
			clear ||
				create(
					"button",
					{ id: id.clear, type: "reset", "aria-label": "Clear" },
					"×",
				),
		);

	// A <u-listboxcontent> directly before the button or the outside input, moved back when a control is inserted before what it was in front of
	const before = contentBefore(cfg);
	const anchor = before === "button" ? button : before && inst.input;
	if (!anchor) find(`#${id.content}`)?.remove();
	else if (anchor.previousElementSibling?.id !== id.content)
		anchor.before(
			find(`#${id.content}`) || create("u-listboxcontent", { id: id.content }),
		);

	// A <u-listboxcontent> inside the button, with the placeholder as a text node of the consumer, patched in place next to what the element renders
	const placeholder = button?.querySelector(`#${id.placeholder}`);
	if (button && cfg.placeholder === null && placeholder)
		button.textContent = "Choose";
	if (button && cfg.placeholder !== null) {
		const el =
			placeholder || create("u-listboxcontent", { id: id.placeholder });
		const nodes = [...el.childNodes];
		const text =
			(nodes.find((node) => node.nodeType === Node.TEXT_NODE) as Text) ||
			el.appendChild(document.createTextNode(""));
		if (text.data !== cfg.placeholder) text.data = cfg.placeholder;
		if (!placeholder) button.replaceChildren(el);
	}

	const reset = find(`#${id.reset}`);
	if (cfg.reset && !reset)
		list.after(create("button", { id: id.reset, type: "reset" }, "Reset")); // After the list, as a reset button directly after the input is its clear button
	else if (!cfg.reset) reset?.remove();

	const label = find(":scope > label");
	const target = labelFor(cfg);
	if (target && !label) form.prepend(create("label", {}, "Country"));
	else if (!target) label?.remove();
	if (target) setAttr(find(":scope > label") as Element, "for", target);
};

mountHarness<HarnessConfig, State>(DEFAULTS, {
	structural: ["id", "type"],
	init: (cfg) => ({
		form: null,
		listbox: null,
		list: null,
		input: null,
		inputKey: cfg.inputKey,
		patch: () => {},
	}),
	unmount: (inst) => {
		inst.form = inst.listbox = inst.list = inst.input = null;
	},
	mount: (inst, patch) => {
		const { cfg } = inst;
		const id = ids(cfg);
		const form = create("form", { id: id.form }) as HTMLFormElement;
		const listbox = create("u-listbox");
		const list = create("ul");

		form.addEventListener("submit", handleSubmit);
		form.addEventListener("reset", (event) =>
			handleReset(event, inst.cfg, patch),
		);
		listbox.append(list);
		form.append(
			listbox,
			create("input", { id: id.after, "aria-label": "After" }),
			create("button", { type: "submit" }, "Send"),
		);

		Object.assign(inst, { form, listbox, list, patch });
		syncAttrs(inst);
		syncControls(inst);
		syncOptions(inst);
		return [form];
	},
	update: (inst, patch) => {
		const has = (...keys: string[]) => keys.some((key) => key in patch);
		if (has("popover", "nofilter", "rewrite")) syncAttrs(inst);
		if (
			has(
				"button",
				"input",
				"inputKey",
				"value",
				"clear",
				"reset",
				"content",
				"placeholder",
			)
		)
			syncControls(inst);
		if (has("options", "checked")) syncOptions(inst);
	},
});
