// Server entry of the server rendered page, see ../vite.ssr.ts
import { render as renderToString } from "svelte/server";
import { ssrConfig } from "../../packages/u-listbox/u-listbox.harness";
import type { SsrRender } from "../vite.ssr";
import Page from "./ssr.u-listbox.svelte";

export const render: SsrRender = (url) => {
	const { head, body } = renderToString(Page, {
		props: { initial: ssrConfig(url) },
	});
	return { head, html: `<div id="root">${body}</div>` };
};
