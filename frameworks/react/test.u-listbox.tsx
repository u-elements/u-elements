// React harness page for the shared u-listbox suite (packages/u-listbox/u-listbox.suite.ts).
// Options are rendered from keyed state, checked and the filter value are controlled inputs,
// and events are bound with onChange, onClick, onReset and onSubmit, which React delegates to its root
import "../../packages/u-listbox/u-listbox";
import {
	contentBefore,
	DEFAULTS,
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
	popoverAttrs,
	tree,
} from "../../packages/u-listbox/u-listbox.harness";
import {
	type CustomElementProps,
	customElement,
	type HarnessProps,
	mountHarness,
} from "./harness";

const UListbox = customElement("u-listbox");
const UListboxContent = customElement("u-listboxcontent");

function Listbox({ cfg, patch }: HarnessProps<HarnessConfig>) {
	if (!cfg.mounted) return null;
	const id = ids(cfg);
	const target = labelFor(cfg);
	const before = contentBefore(cfg);

	const option = (option: Option) => (
		<li key={option.key} hidden={option.hidden}>
			{cfg.type === "link" ? (
				<a href={`#${option.key}`}>{option.text}</a>
			) : (
				<label>
					<input
						type={cfg.type}
						name={cfg.id}
						value={option.key}
						{...(cfg.controlled
							? { checked: isChecked(cfg, option) }
							: { defaultChecked: isChecked(cfg, option) })}
						onChange={(event) =>
							handleChange(event.nativeEvent, cfg, (checked) =>
								patch({ checked }),
							)
						}
						onClick={(event) => handleClick(event.nativeEvent, cfg)}
					/>
					{option.text}
				</label>
			)}
		</li>
	);
	const input = cfg.input && (
		<input
			key={cfg.inputKey}
			{...inputAttrs(cfg)}
			value={cfg.value}
			onChange={(event) => handleInput(event.nativeEvent, cfg, patch)}
		/>
	);

	return (
		<form
			id={id.form}
			onSubmit={(event) => handleSubmit(event.nativeEvent)}
			onReset={(event) => handleReset(event.nativeEvent, cfg, patch)}
		>
			{target && <label htmlFor={target}>Country</label>}
			{before === "input" && <UListboxContent id={id.content} />}
			{cfg.input === "outside" && input}
			{before === "button" && <UListboxContent id={id.content} />}
			{cfg.button && (
				<button
					type="button"
					id={id.button}
					popoverTarget={ids(cfg).popover}
					aria-controls={cfg.id}
				>
					{cfg.placeholder === null ? (
						"Choose"
					) : (
						<UListboxContent id={id.placeholder}>
							{cfg.placeholder}
						</UListboxContent>
					)}
				</button>
			)}
			<div {...(popoverAttrs(cfg) as CustomElementProps)}>
				{cfg.input === "inside" && input}
				<UListbox {...(listboxAttrs(cfg) as CustomElementProps)}>
					<ul>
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
					</ul>
				</UListbox>
				{cfg.reset && (
					<button type="reset" id={id.reset}>
						Reset
					</button>
				)}
			</div>
			<input id={id.after} aria-label="After" />
			<button type="submit">Send</button>
		</form>
	);
}

mountHarness(DEFAULTS, Listbox);
