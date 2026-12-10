// Server entry of the server rendered page, see ../vite.ssr.ts
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import { ssrConfig } from "../../packages/u-listbox/u-listbox.harness";
import type { SsrRender } from "../vite.ssr";
import Page from "./ssr.u-listbox.vue";

export const render: SsrRender = async (url) => {
	const app = createSSRApp(Page, { initial: ssrConfig(url) });
	return { html: `<div id="root">${await renderToString(app)}</div>` };
};
