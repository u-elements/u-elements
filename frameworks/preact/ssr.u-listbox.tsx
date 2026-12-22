// Preact server rendered page for packages/u-listbox/u-listbox.ssr.ts: the markup of ./test.u-listbox.tsx,
// with the parts the hydration setups use, rendered in Node by ./ssr.server.tsx and hydrated by ./ssr.client.tsx.
// With ssr, it renders what the docs recommend for hydration: the content of <u-listboxcontent> as dangerouslySetInnerHTML, as it adds its own children before hydration
import type { HTMLAttributes } from "preact";
import { useState } from "preact/hooks";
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
	const content = (id: string, placeholder?: string) =>
		cfg.ssr ? (
			<UListboxContent
				id={id}
				// biome-ignore lint/security/noDangerouslySetInnerHtml: The markup the docs recommend, with the placeholder escaped
				dangerouslySetInnerHTML={{ __html: toHTML(placeholder || "") }}
			/>
		) : (
			<UListboxContent id={id}>{placeholder}</UListboxContent>
		);

	const option = (option: Option) => (
		<li key={option.key}>
			<label>
				<input
					type="checkbox"
					name={cfg.id}
					value={option.key}
					checked={isChecked(cfg, option)}
					onChange={(event) =>
						handleChange(event, cfg, (checked) =>
							setCfg((prev) => ({ ...prev, checked })),
						)
					}
				/>
				{option.text}
			</label>
		</li>
	);
	const input = cfg.input && <input {...inputAttrs(cfg)} />;

	return (
		<form id={id.form} data-checked={cfg.checked.join()}>
			{target && <label for={target}>Country</label>}
			{before === "input" && content(id.content)}
			{cfg.input === "outside" && input}
			{before === "button" && content(id.content)}
			{cfg.button && (
				<button
					type="button"
					id={id.button}
					popovertarget={ids(cfg).popover}
					aria-controls={cfg.id}
				>
					{cfg.placeholder === null
						? "Choose"
						: content(id.placeholder, cfg.placeholder)}
				</button>
			)}
			<div {...(popoverAttrs(cfg) as HTMLAttributes<HTMLDivElement>)}>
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
			</div>
			<input id={id.after} aria-label="After" />
		</form>
	);
}
