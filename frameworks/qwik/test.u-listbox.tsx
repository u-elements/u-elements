// Qwik harness page for the shared u-listbox suite (packages/u-listbox/u-listbox.suite.ts).
// Options are rendered from a keyed store, checked and the filter value are bound to the store,
// and events are bound with Qwik on*$ event props, see ./harness.tsx for the dispatch order
import { $, component$, Fragment } from "@qwik.dev/core";
import "../../packages/u-listbox/u-listbox";
import {
	contentBefore,
	DEFAULTS,
	type HarnessConfig,
	type HarnessPatch,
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
	type CustomElementProps,
	customElement,
	type HarnessProps,
	mountHarness,
	resolve,
} from "./harness";

const UListbox = customElement("u-listbox");
const UListboxContent = customElement("u-listboxcontent");

const Listbox = component$(({ cfg }: HarnessProps<HarnessConfig>) => {
	const onChange = $((event: Event) =>
		handleChange(event, cfg, (checked) => {
			cfg.checked = checked;
		}),
	);
	const onClick = $((event: Event) => handleClick(event, cfg));
	const onInput = $((event: Event) =>
		handleInput(event, cfg, (patch: HarnessPatch) => {
			Object.assign(cfg, patch);
		}),
	);
	const onReset = $((event: Event) =>
		handleReset(event, cfg, (patch: HarnessPatch) => {
			Object.assign(cfg, patch);
		}),
	);
	const onSubmit = $((event: Event) => handleSubmit(event));
	resolve(onChange, onClick, onInput, onReset, onSubmit);

	if (!cfg.mounted) return null;
	const id = ids(cfg);
	const target = labelFor(cfg);
	const before = contentBefore(cfg);

	const option = (option: Option) => (
		<li key={option.key}>
			{cfg.type === "link" ? (
				<a href={`#${option.key}`} hidden={option.hidden}>
					{option.text}
				</a>
			) : (
				<label hidden={option.hidden}>
					<input
						type={cfg.type}
						name={cfg.id}
						value={option.key}
						disabled={option.disabled}
						checked={isChecked(cfg, option)}
						onChange$={onChange}
						onClick$={onClick}
					/>
					{option.text}
				</label>
			)}
		</li>
	);
	// A function, as Qwik removes an element again when the same JSX element is placed two places in the tree
	const input = () => (
		<input
			key={`input-${cfg.inputKey}`}
			{...inputAttrs(cfg)}
			value={cfg.value}
			onInput$={onInput}
		/>
	);
	const clear = () => (
		<button key="clear" type="reset" id={id.clear} aria-label="Clear">
			×
		</button>
	);

	return (
		<form id={id.form} onSubmit$={onSubmit} onReset$={onReset}>
			{target && <label for={target}>Country</label>}
			{before === "input" && <UListboxContent id={id.content} />}
			{cfg.input === "outside" && input()}
			{cfg.input === "outside" && cfg.clear && clear()}
			{before === "button" && <UListboxContent id={id.content} />}
			{cfg.button && (
				<button type="button" id={id.button} popovertarget={cfg.id}>
					{cfg.placeholder === null ? (
						"Choose"
					) : (
						<UListboxContent id={id.placeholder}>
							{cfg.placeholder}
						</UListboxContent>
					)}
				</button>
			)}
			<UListbox {...(listboxAttrs(cfg) as CustomElementProps)}>
				{cfg.input === "inside" && input()}
				{cfg.input === "inside" && cfg.clear && clear()}
				<ul>
					{/* Keyed fragment, as an array child going from or to empty makes Qwik re-create the following siblings */}
					<Fragment key="options">
						{tree(cfg.options).map((node) =>
							isGroup(node) ? (
								<li key={node.key}>
									<strong>{node.title}</strong>
									<ul>{node.options.map(option)}</ul>
								</li>
							) : (
								option(node)
							),
						)}
					</Fragment>
				</ul>
				{cfg.reset && (
					<button type="reset" id={id.reset}>
						Reset
					</button>
				)}
			</UListbox>
			<input id={id.after} aria-label="After" />
			<button type="submit">Send</button>
		</form>
	);
});

mountHarness(DEFAULTS, Listbox);
