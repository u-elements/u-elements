<svelte:options runes={true} />
<script lang="ts">
// Svelte server rendered page for packages/u-listbox/u-listbox.ssr.ts: the markup of ./test.u-listbox.svelte,
// with the parts the hydration setups use, rendered in Node by ./ssr.server.ts and hydrated by ./ssr.client.ts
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

const { initial }: { initial: HarnessConfig } = $props();
// svelte-ignore state_referenced_locally
const cfg = $state(initial); // Only the initial state, as the page owns it from there
</script>

{#snippet item(option: Option)}
	<li>
		<label><input
			type="checkbox"
			name={cfg.id}
			value={option.key}
			checked={isChecked(cfg, option)}
			onchange={(event: Event) => handleChange(event, cfg, (checked) => { cfg.checked = checked; })}
		/>{option.text}</label>
	</li>
{/snippet}

{#snippet filter()}
	<input {...inputAttrs(cfg)} />
{/snippet}

<form id={ids(cfg).form} data-checked={cfg.checked.join()}>
	{#if labelFor(cfg)}<label for={labelFor(cfg)}>Country</label>{/if}
	{#if contentBefore(cfg) === "input"}<u-listboxcontent id={ids(cfg).content}></u-listboxcontent>{/if}
	{#if cfg.input === "outside"}{@render filter()}{/if}
	{#if contentBefore(cfg) === "button"}<u-listboxcontent id={ids(cfg).content}></u-listboxcontent>{/if}
	{#if cfg.button}
		<button type="button" id={ids(cfg).button} popovertarget={ids(cfg).popover} aria-controls={cfg.id}>
			{#if cfg.placeholder === null}
				Choose
			{:else if cfg.ssr}
				<!-- The markup the docs recommend: Svelte never looks inside {@html}, where <u-listboxcontent> adds the copy of the selected option -->
				{@html `<u-listboxcontent id="${ids(cfg).placeholder}">${cfg.placeholder}</u-listboxcontent>`}
			{:else}
				<u-listboxcontent id={ids(cfg).placeholder}>{cfg.placeholder}</u-listboxcontent>
			{/if}
		</button>
	{/if}
	<div {...popoverAttrs(cfg)}>
		{#if cfg.input === "inside"}{@render filter()}{/if}
		<u-listbox {...listboxAttrs(cfg)}>
			<ul>
				{#each tree(cfg.options) as node (node.key)}
					{#if isGroup(node)}
						<li>
							<strong>{node.title}</strong>
							<ul>
								{#each node.options as option (option.key)}
									{@render item(option)}
								{/each}
							</ul>
						</li>
					{:else}
						{@render item(node)}
					{/if}
				{/each}
			</ul>
		</u-listbox>
	</div>
	<input id={ids(cfg).after} aria-label="After" />
</form>
