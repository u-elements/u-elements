// React server rendered page for packages/u-listbox/u-listbox.ssr.ts: the markup of ./test.u-listbox.tsx,
// with the parts the hydration setups use, rendered in Node by ./ssr.server.tsx and hydrated by ./ssr.client.tsx.
// With ssr, it renders what the docs recommend for hydration: suppressHydrationWarning on every element <u-listbox> writes attributes on,
// and the content of <u-listboxcontent> as dangerouslySetInnerHTML, as it adds its own children before hydration
import { useState } from "react";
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
import { type CustomElementProps, customElement } from "./harness";

const UListbox = customElement("u-listbox");
const UListboxContent = customElement("u-listboxcontent");
const toHTML = (text: string) =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function Page({ initial }: { initial: HarnessConfig }) {
	const [cfg, setCfg] = useState(initial);
	const id = ids(cfg);
	const target = labelFor(cfg);
	const before = contentBefore(cfg);
	const ssr = cfg.ssr ? { suppressHydrationWarning: true } : {};
	const content = (id: string, placeholder?: string) =>
		cfg.ssr ? (
			<UListboxContent
				id={id}
				{...ssr}
				// biome-ignore lint/security/noDangerouslySetInnerHtml: The markup the docs recommend, with the placeholder escaped
				dangerouslySetInnerHTML={{ __html: toHTML(placeholder || "") }}
			/>
		) : (
			<UListboxContent id={id}>{placeholder}</UListboxContent>
		);

	const option = (option: Option) => (
		<li key={option.key} {...ssr}>
			<label>
				<input
					type="checkbox"
					name={cfg.id}
					value={option.key}
					{...ssr}
					checked={isChecked(cfg, option)}
					onChange={(event) =>
						handleChange(event.nativeEvent, cfg, (checked) =>
							setCfg((prev) => ({ ...prev, checked })),
						)
					}
				/>
				{option.text}
			</label>
		</li>
	);
	const input = cfg.input && <input {...inputAttrs(cfg)} {...ssr} />;

	return (
		<form id={id.form} data-checked={cfg.checked.join()}>
			{target && <label htmlFor={target}>Country</label>}
			{before === "input" && content(id.content)}
			{cfg.input === "outside" && input}
			{before === "button" && content(id.content)}
			{cfg.button && (
				<button
					type="button"
					id={id.button}
					popoverTarget={ids(cfg).popover}
					aria-controls={cfg.id}
					{...ssr}
				>
					{cfg.placeholder === null
						? "Choose"
						: content(id.placeholder, cfg.placeholder)}
				</button>
			)}
			<div {...(popoverAttrs(cfg) as CustomElementProps)}>
				{cfg.input === "inside" && input}
				<UListbox {...(listboxAttrs(cfg) as CustomElementProps)} {...ssr}>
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
				</UListbox>
			</div>
			<input id={id.after} aria-label="After" />
		</form>
	);
}
