<svelte:options runes={true} />
<!-- Runes mode, as the component itself uses no rune and would otherwise compile in legacy mode, where every state write re-renders the whole block -->
<script lang="ts">
// Svelte harness page for the shared u-listbox suite (packages/u-listbox/u-listbox.suite.ts).
// Options are rendered from keyed $state, checked and the filter value are bound to state,
// and events are bound with onchange, onclick and oninput, which Svelte delegates to its root, and onreset and onsubmit, which it attaches to the element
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
import { harnessState } from "./harness.svelte";

const harness = harnessState(DEFAULTS);
const patch = (cfg: HarnessConfig) => (patch: HarnessPatch) =>
	Object.assign(cfg, patch);
</script>

{#snippet item(cfg: HarnessConfig, option: Option)}
	<li>
		{#if cfg.type === "link"}
			<a href={`#${option.key}`} hidden={option.hidden}>{option.text}</a>
		{:else}
			<label hidden={option.hidden}><input
				type={cfg.type}
				name={cfg.id}
				value={option.key}
				disabled={option.disabled}
				checked={isChecked(cfg, option)}
				onchange={(event: Event) => handleChange(event, cfg, (checked) => patch(cfg)({ checked }))}
				onclick={(event: Event) => handleClick(event, cfg)}
			/>{option.text}</label>
		{/if}
	</li>
{/snippet}

{#snippet filter(cfg: HarnessConfig)}
	{#key cfg.inputKey}
		<input
			{...inputAttrs(cfg)}
			value={cfg.value}
			oninput={(event: Event) => handleInput(event, cfg, patch(cfg))}
		/>
	{/key}
	{#if cfg.clear}<button type="reset" id={ids(cfg).clear} aria-label="Clear">×</button>{/if}
{/snippet}

{#each harness.cfgs as cfg, index (index)}
	{#if cfg.mounted}
		<form
			id={ids(cfg).form}
			onsubmit={handleSubmit}
			onreset={(event: Event) => handleReset(event, cfg, patch(cfg))}
		>
			{#if labelFor(cfg)}<label for={labelFor(cfg)}>Country</label>{/if}
			{#if contentBefore(cfg) === "input"}<u-listboxcontent id={ids(cfg).content}></u-listboxcontent>{/if}
			{#if cfg.input === "outside"}{@render filter(cfg)}{/if}
			{#if contentBefore(cfg) === "button"}<u-listboxcontent id={ids(cfg).content}></u-listboxcontent>{/if}
			{#if cfg.button}
				<button type="button" id={ids(cfg).button} popovertarget={cfg.id}>
					{#if cfg.placeholder === null}Choose{:else}<u-listboxcontent id={ids(cfg).placeholder}>{cfg.placeholder}</u-listboxcontent>{/if}
				</button>
			{/if}
			<u-listbox {...listboxAttrs(cfg)}>
				{#if cfg.input === "inside"}{@render filter(cfg)}{/if}
				<ul>
					{#each tree(cfg.options) as node (node.key)}
						{#if isGroup(node)}
							<li>
								<strong>{node.title}</strong>
								<ul>
									{#each node.options as option (option.key)}
										{@render item(cfg, option)}
									{/each}
								</ul>
							</li>
						{:else}
							{@render item(cfg, node)}
						{/if}
					{/each}
				</ul>
				{#if cfg.reset}<button type="reset" id={ids(cfg).reset}>Reset</button>{/if}
			</u-listbox>
			<input id={ids(cfg).after} aria-label="After" />
			<button type="submit">Send</button>
		</form>
	{/if}
{/each}
