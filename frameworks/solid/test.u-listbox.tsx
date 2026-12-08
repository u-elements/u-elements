// Solid harness page for the shared u-listbox suite (packages/u-listbox/u-listbox.suite.ts).
// Options are rendered from a store keyed by their key, checked and the filter value are bound to the store,
// and events are bound with onClick and onInput, which Solid delegates to the document, and onChange, onReset and onSubmit, which it attaches to the element
import { For, Show } from "solid-js";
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
	labelFor,
	listboxAttrs,
	type Option,
	tree,
} from "../../packages/u-listbox/u-listbox.harness";
import {
	attrs,
	customElement,
	type HarnessProps,
	mountHarness,
} from "./harness";

const UListbox = customElement("u-listbox");
const UListboxContent = customElement("u-listboxcontent");
type ItemProps = HarnessProps<HarnessConfig> & { name: string }; // The key of the option or group

// <For> keys by identity, so iterate the keys to reuse elements across updates that carry new objects
const keys = (items: { key: string }[]) => items.map((item) => item.key);

// Module level, as a component defined inside another is re-created on every call
const Item = (props: ItemProps) => {
	const option = () =>
		props.cfg.options.find((option) => option.key === props.name) as Option;

	return (
		<li>
			<Show
				when={props.cfg.type !== "link"}
				fallback={
					<a href={`#${props.name}`} hidden={option().hidden}>
						{option().text}
					</a>
				}
			>
				<label hidden={option().hidden}>
					<input
						type={props.cfg.type}
						name={props.cfg.id}
						value={props.name}
						disabled={option().disabled}
						checked={isChecked(props.cfg, option())}
						onChange={(event) =>
							handleChange(event, props.cfg, (checked) =>
								props.patch({ checked }),
							)
						}
						onClick={(event) => handleClick(event, props.cfg)}
					/>
					{option().text}
				</label>
			</Show>
		</li>
	);
};

const Items = (props: ItemProps) => {
	const group = () =>
		tree(props.cfg.options).find((node) => node.key === props.name) as Group;

	return (
		<li>
			<strong>{group().title}</strong>
			<ul>
				<For each={keys(group().options)}>
					{(key) => <Item cfg={props.cfg} patch={props.patch} name={key} />}
				</For>
			</ul>
		</li>
	);
};

const Input = (props: HarnessProps<HarnessConfig>) => (
	<>
		<For each={[props.cfg.inputKey]}>
			{/* Re-created when inputKey changes, like key= in React */}
			{() => (
				<input
					{...attrs(inputAttrs(props.cfg))}
					value={props.cfg.value}
					onInput={(event) => handleInput(event, props.cfg, props.patch)}
				/>
			)}
		</For>
		<Show when={props.cfg.clear}>
			<button type="reset" id={ids(props.cfg).clear} aria-label="Clear">
				×
			</button>
		</Show>
	</>
);

function Listbox(props: HarnessProps<HarnessConfig>) {
	return (
		<Show when={props.cfg.mounted}>
			<form
				id={ids(props.cfg).form}
				onSubmit={handleSubmit}
				onReset={(event) => handleReset(event, props.cfg, props.patch)}
			>
				<Show when={labelFor(props.cfg)}>
					{(target) => <label for={target()}>Country</label>}
				</Show>
				<Show when={contentBefore(props.cfg) === "input"}>
					<UListboxContent id={ids(props.cfg).content} />
				</Show>
				<Show when={props.cfg.input === "outside"}>
					<Input cfg={props.cfg} patch={props.patch} />
				</Show>
				<Show when={contentBefore(props.cfg) === "button"}>
					<UListboxContent id={ids(props.cfg).content} />
				</Show>
				<Show when={props.cfg.button}>
					<button
						type="button"
						id={ids(props.cfg).button}
						popovertarget={props.cfg.id}
					>
						<Show when={props.cfg.placeholder !== null} fallback="Choose">
							<UListboxContent id={ids(props.cfg).placeholder}>
								{props.cfg.placeholder}
							</UListboxContent>
						</Show>
					</button>
				</Show>
				<UListbox {...attrs(listboxAttrs(props.cfg))}>
					<Show when={props.cfg.input === "inside"}>
						<Input cfg={props.cfg} patch={props.patch} />
					</Show>
					<ul>
						<For each={keys(tree(props.cfg.options))}>
							{(key) =>
								key.startsWith("group-") ? ( // A key never changes kind, so the branch needs no tracking
									<Items cfg={props.cfg} patch={props.patch} name={key} />
								) : (
									<Item cfg={props.cfg} patch={props.patch} name={key} />
								)
							}
						</For>
					</ul>
					<Show when={props.cfg.reset}>
						<button type="reset" id={ids(props.cfg).reset}>
							Reset
						</button>
					</Show>
				</UListbox>
				<input id={ids(props.cfg).after} aria-label="After" />
				<button type="submit">Send</button>
			</form>
		</Show>
	);
}

mountHarness(DEFAULTS, Listbox);
