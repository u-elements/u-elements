<script setup lang="ts">
// Vue harness page for the shared u-listbox suite (packages/u-listbox/u-listbox.suite.ts).
// Options are rendered from keyed reactive state, checked and the filter value are bound to state,
// and events are bound with Vue event listeners, which Vue attaches directly to the element.
// With ssr, it renders what the docs recommend for hydration: data-allow-mismatch on <u-listboxcontent>, as it adds its own children before hydration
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
import { harnessState } from "./harness";

const state = harnessState(DEFAULTS);
const patch = (cfg: HarnessConfig) => (patch: HarnessPatch) =>
	Object.assign(cfg, patch);

// Bound with v-bind, as the checkbox or radio is rendered both in the list and in groups
const checkbox = (cfg: HarnessConfig, option: Option) => ({
	type: cfg.type,
	name: cfg.id,
	value: option.key,
	disabled: !!option.disabled,
	checked: isChecked(cfg, option),
	onChange: (event: Event) =>
		handleChange(event, cfg, (checked) => {
			cfg.checked = checked;
		}),
	onClick: (event: Event) => handleClick(event, cfg),
});
// On <u-listboxcontent>, without a value, as it differs in text and children
const mismatch = (cfg: HarnessConfig) =>
	cfg.ssr ? { "data-allow-mismatch": "" } : {};
const link = (option: Option) => ({
	href: `#${option.key}`,
	hidden: !!option.hidden,
});
</script>

<template>
  <template v-for="(cfg, index) in state.cfgs" :key="index">
    <form
      v-if="cfg.mounted"
      :id="ids(cfg).form"
      @submit="handleSubmit"
      @reset="handleReset($event, cfg, patch(cfg))"
    >
      <label v-if="labelFor(cfg)" :for="labelFor(cfg) || undefined">Country</label>
      <u-listboxcontent v-if="contentBefore(cfg) === 'input'" :id="ids(cfg).content" v-bind="mismatch(cfg)"></u-listboxcontent>
      <input
        v-if="cfg.input === 'outside'"
        :key="cfg.inputKey"
        v-bind="inputAttrs(cfg)"
        :value="cfg.value"
        @input="handleInput($event, cfg, patch(cfg))"
      />
      <u-listboxcontent v-if="contentBefore(cfg) === 'button'" :id="ids(cfg).content" v-bind="mismatch(cfg)"></u-listboxcontent>
      <button v-if="cfg.button" type="button" :id="ids(cfg).button" :popovertarget="cfg.id">
        <template v-if="cfg.placeholder === null">Choose</template>
        <u-listboxcontent v-else :id="ids(cfg).placeholder" v-bind="mismatch(cfg)">{{ cfg.placeholder }}</u-listboxcontent>
      </button>
      <u-listbox v-bind="listboxAttrs(cfg)">
        <input
          v-if="cfg.input === 'inside'"
          :key="cfg.inputKey"
          v-bind="inputAttrs(cfg)"
          :value="cfg.value"
          @input="handleInput($event, cfg, patch(cfg))"
        />
        <ul>
          <template v-for="node in tree(cfg.options)" :key="node.key">
            <li v-if="isGroup(node)">
              <strong>{{ node.title }}</strong>
              <ul>
                <li v-for="option in node.options" :key="option.key">
                  <a v-if="cfg.type === 'link'" v-bind="link(option)">{{ option.text }}</a>
                  <label v-else :hidden="!!option.hidden"><input v-bind="checkbox(cfg, option)" />{{ option.text }}</label>
                </li>
              </ul>
            </li>
            <li v-else>
              <a v-if="cfg.type === 'link'" v-bind="link(node)">{{ node.text }}</a>
              <label v-else :hidden="!!node.hidden"><input v-bind="checkbox(cfg, node)" />{{ node.text }}</label>
            </li>
          </template>
        </ul>
        <button v-if="cfg.reset" type="reset" :id="ids(cfg).reset">Reset</button>
      </u-listbox>
      <input :id="ids(cfg).after" aria-label="After" />
      <button type="submit">Send</button>
    </form>
  </template>
</template>
