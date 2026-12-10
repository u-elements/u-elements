// Browser entry of the server rendered page, see ../vite.ssr.ts
import "../../packages/u-listbox/u-listbox"; // First, so the elements upgrade the server markup before it is hydrated
import { createSSRApp, nextTick } from "vue";
import { ssrConfig } from "../../packages/u-listbox/u-listbox.harness";
import Page from "./ssr.u-listbox.vue";

window.ssrHydrate = () => {
	createSSRApp(Page, { initial: ssrConfig(location.href) }).mount("#root");
	return nextTick();
};
