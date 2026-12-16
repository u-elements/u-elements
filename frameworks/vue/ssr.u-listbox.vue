<script setup lang="ts">
// Vue server rendered page for packages/u-listbox/u-listbox.ssr.ts: the markup of ./test.u-listbox.vue,
// with the parts the hydration setups use, rendered in Node by ./ssr.server.ts and hydrated by ./ssr.client.ts.
// With ssr, it renders what the docs recommend for hydration: data-allow-mismatch on <u-listboxcontent>, as it adds its own children before hydration
import { reactive } from "vue";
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

const props = defineProps<{ initial: HarnessConfig }>();
const cfg = reactive({ ...props.initial }); // Only the initial state, as the page owns it from there

// Bound with v-bind, as the checkbox is rendered both in the list and in groups
const checkbox = (option: Option) => ({
	type: "checkbox",
	name: cfg.id,
	value: option.key,
	checked: isChecked(cfg, option),
	onChange: (event: Event) =>
		handleChange(event, cfg, (checked) => {
			cfg.checked = checked;
		}),
});
// On <u-listboxcontent>, without a value, as it differs in text and children
const mismatch = () => (cfg.ssr ? { "data-allow-mismatch": "" } : {});
</script>

<template>
  <form :id="ids(cfg).form" :data-checked="cfg.checked.join()">
    <label v-if="labelFor(cfg)" :for="labelFor(cfg) || undefined">Country</label>
    <u-listboxcontent v-if="contentBefore(cfg) === 'input'" :id="ids(cfg).content" v-bind="mismatch()"></u-listboxcontent>
    <input v-if="cfg.input === 'outside'" v-bind="inputAttrs(cfg)" />
    <u-listboxcontent v-if="contentBefore(cfg) === 'button'" :id="ids(cfg).content" v-bind="mismatch()"></u-listboxcontent>
    <button v-if="cfg.button" type="button" :id="ids(cfg).button" :popovertarget="ids(cfg).popover" :aria-controls="cfg.id">
      <template v-if="cfg.placeholder === null">Choose</template>
      <u-listboxcontent v-else :id="ids(cfg).placeholder" v-bind="mismatch()">{{ cfg.placeholder }}</u-listboxcontent>
    </button>
    <div v-bind="popoverAttrs(cfg)">
      <input v-if="cfg.input === 'inside'" v-bind="inputAttrs(cfg)" />
      <u-listbox v-bind="listboxAttrs(cfg)">
        <ul>
          <template v-for="node in tree(cfg.options)" :key="node.key">
            <li v-if="isGroup(node)">
              <strong>{{ node.title }}</strong>
              <ul>
                <li v-for="option in node.options" :key="option.key">
                  <label><input v-bind="checkbox(option)" />{{ option.text }}</label>
                </li>
              </ul>
            </li>
            <li v-else>
              <label><input v-bind="checkbox(node)" />{{ node.text }}</label>
            </li>
          </template>
        </ul>
      </u-listbox>
    </div>
    <input :id="ids(cfg).after" aria-label="After" />
  </form>
</template>
