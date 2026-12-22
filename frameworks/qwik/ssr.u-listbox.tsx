// Qwik server rendered page for packages/u-listbox/u-listbox.ssr.ts: the markup of ./test.u-listbox.tsx,
// with the parts the hydration setups use, rendered in Node by ./ssr.server.tsx and resumed in the browser
import {
	$,
	component$,
	Fragment,
	type JSXOutput,
	type QwikIntrinsicElements,
	useStore,
} from "@qwik.dev/core";
import {
	contentBefore,
	type HarnessConfig,
	handleChange,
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

// Typed as components to allow any attribute, like customElement in ./harness.tsx, which loads the Qwik loader and so can not be imported in Node
type CustomElementProps = QwikIntrinsicElements["div"] &
	Record<string, unknown>;
type CustomElement = (props: CustomElementProps) => JSXOutput;
const UListbox = "u-listbox" as unknown as CustomElement;
const UListboxContent = "u-listboxcontent" as unknown as CustomElement;

export const Page = component$(({ initial }: { initial: HarnessConfig }) => {
	const cfg = useStore(initial);
	const onChange = $((event: Event) =>
		handleChange(event, cfg, (checked) => {
			cfg.checked = checked;
		}),
	);
	const id = ids(cfg);
	const target = labelFor(cfg);
	const before = contentBefore(cfg);

	const option = (option: Option) => (
		<li key={option.key}>
			<label>
				<input
					type="checkbox"
					name={cfg.id}
					value={option.key}
					checked={isChecked(cfg, option)}
					onChange$={onChange}
				/>
				{option.text}
			</label>
		</li>
	);
	const input = () => <input {...inputAttrs(cfg)} />;

	return (
		<form id={id.form} data-checked={cfg.checked.join()}>
			{target && <label for={target}>Country</label>}
			{before === "input" && <UListboxContent id={id.content} />}
			{cfg.input === "outside" && input()}
			{before === "button" && <UListboxContent id={id.content} />}
			{cfg.button &&
				(cfg.placeholder !== null && cfg.ssr ? (
					// The markup the docs recommend: in development, Qwik refuses to render a custom element in a <button> on the server, and it never looks inside dangerouslySetInnerHTML
					<button
						type="button"
						id={id.button}
						popovertarget={ids(cfg).popover}
						aria-controls={cfg.id}
						// biome-ignore lint/security/noDangerouslySetInnerHtml: The markup the docs recommend, with the text of the harness
						dangerouslySetInnerHTML={`<u-listboxcontent id="${id.placeholder}">${cfg.placeholder}</u-listboxcontent>`}
					/>
				) : (
					<button
						type="button"
						id={id.button}
						popovertarget={ids(cfg).popover}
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
				))}
			<div {...(popoverAttrs(cfg) as CustomElementProps)}>
				{cfg.input === "inside" && input()}
				<UListbox {...(listboxAttrs(cfg) as CustomElementProps)}>
					<ul>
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
				</UListbox>
			</div>
			<input id={id.after} aria-label="After" />
		</form>
	);
});
