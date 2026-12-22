// Solid server rendered page for packages/u-listbox/u-listbox.ssr.ts: the markup of ./test.u-listbox.tsx,
// with the parts the hydration setups use, rendered in Node by ./ssr.server.tsx and hydrated by ./ssr.client.tsx
import { For, Show } from "solid-js";
import { createStore } from "solid-js/store";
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
import { attrs, customElement } from "./harness";

const UListbox = customElement("u-listbox");
const UListboxContent = customElement("u-listboxcontent");

export const Page = (props: { initial: HarnessConfig }) => {
	const [cfg, setCfg] = createStore(props.initial);

	// Functions and not components, as they read the store of the page
	const item = (option: Option) => (
		<li>
			<label>
				<input
					type="checkbox"
					name={cfg.id}
					value={option.key}
					checked={isChecked(cfg, option)}
					onChange={(event) =>
						handleChange(event, cfg, (checked) => setCfg("checked", checked))
					}
				/>
				{option.text}
			</label>
		</li>
	);
	const input = () => <input {...attrs(inputAttrs(cfg))} />;

	return (
		<form id={ids(cfg).form} data-checked={cfg.checked.join()}>
			<Show when={labelFor(cfg)}>
				{(target) => <label for={target()}>Country</label>}
			</Show>
			<Show when={contentBefore(cfg) === "input"}>
				<UListboxContent id={ids(cfg).content} />
			</Show>
			<Show when={cfg.input === "outside"}>{input()}</Show>
			<Show when={contentBefore(cfg) === "button"}>
				<UListboxContent id={ids(cfg).content} />
			</Show>
			<Show when={cfg.button}>
				<button
					type="button"
					id={ids(cfg).button}
					popovertarget={ids(cfg).popover}
					aria-controls={cfg.id}
				>
					<Show when={cfg.placeholder !== null} fallback="Choose">
						<UListboxContent id={ids(cfg).placeholder}>
							{cfg.placeholder}
						</UListboxContent>
					</Show>
				</button>
			</Show>
			<div {...attrs(popoverAttrs(cfg))}>
				<Show when={cfg.input === "inside"}>{input()}</Show>
				<UListbox {...attrs(listboxAttrs(cfg))}>
					<ul>
						<For each={tree(cfg.options)}>
							{(node) =>
								isGroup(node) ? (
									<li>
										<strong>{node.title}</strong>
										<ul>
											<For each={node.options}>{(option) => item(option)}</For>
										</ul>
									</li>
								) : (
									item(node)
								)
							}
						</For>
					</ul>
				</UListbox>
			</div>
			<input id={ids(cfg).after} aria-label="After" />
		</form>
	);
};
