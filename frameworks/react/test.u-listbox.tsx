// React harness page for the shared u-listbox suite (packages/u-listbox/u-listbox.suite.ts).
// Options are rendered from keyed state, checked and the filter value are controlled inputs,
// and events are bound with onChange, onClick, onReset and onSubmit, which React delegates to its root.
// With ssr, it renders what the docs recommend for hydration: suppressHydrationWarning on every element <u-listbox> writes attributes on,
// and the content of <u-listboxcontent> as dangerouslySetInnerHTML, as it adds its own children before hydration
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
const toHTML = (text: string) =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function Listbox({ cfg, patch }: HarnessProps<HarnessConfig>) {
	if (!cfg.mounted) return null;
	const id = ids(cfg);
	const target = labelFor(cfg);
	const before = contentBefore(cfg);
	const ssr = cfg.ssr ? { suppressHydrationWarning: true } : {};
	const content = (id: string, placeholder?: string) =>
		cfg.ssr ? (
			<UListboxContent
				id={id}
				{...ssr}
				// biome-ignore lint/security/noDangerouslySetInnerHtml: The recipe in the docs for hydration, with the placeholder escaped
				dangerouslySetInnerHTML={{ __html: toHTML(placeholder || "") }}
			/>
		) : (
			<UListboxContent id={id}>{placeholder}</UListboxContent>
		);

	const option = (option: Option) => (
		<li key={option.key} {...ssr}>
			{cfg.type === "link" ? (
				<a href={`#${option.key}`} hidden={option.hidden} {...ssr}>
					{option.text}
				</a>
			) : (
				<label hidden={option.hidden}>
					<input
						type={cfg.type}
						name={cfg.id}
						value={option.key}
						disabled={option.disabled}
						{...ssr}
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
			{...ssr}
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
			{before === "input" && content(id.content)}
			{cfg.input === "outside" && input}
			{before === "button" && content(id.content)}
			{cfg.button && (
				<button type="button" id={id.button} popoverTarget={cfg.id} {...ssr}>
					{cfg.placeholder === null
						? "Choose"
						: content(id.placeholder, cfg.placeholder)}
				</button>
			)}
			<UListbox {...(listboxAttrs(cfg) as CustomElementProps)}>
				{cfg.input === "inside" && input}
				<ul {...ssr}>
					{tree(cfg.options).map((node) =>
						isGroup(node) ? (
							<li key={node.key} {...ssr}>
								<strong {...ssr}>{node.title}</strong>
								<ul {...ssr}>{node.options.map(option)}</ul>
							</li>
						) : (
							option(node)
						),
					)}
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
}

mountHarness(DEFAULTS, Listbox);
