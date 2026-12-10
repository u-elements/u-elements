// Server entry of the server rendered page, see ../vite.ssr.ts
import { renderToString } from "@qwik.dev/core/server";
import { ssrConfig } from "../../packages/u-listbox/u-listbox.harness";
import type { SsrRender } from "../vite.ssr";
import { Page } from "./ssr.u-listbox";

export const render: SsrRender = async (url) => {
	const { html } = await renderToString(<Page initial={ssrConfig(url)} />, {
		containerTagName: "div", // Only the page, and not a document
		qwikLoader: "never", // Loaded by ./ssr.client.ts, as Vite can not analyze it as an inline script
	});
	return { html };
};
