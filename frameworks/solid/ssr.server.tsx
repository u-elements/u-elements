// Server entry of the server rendered page, see ../vite.ssr.ts
import { generateHydrationScript, renderToString } from "solid-js/web";
import { ssrConfig } from "../../packages/u-listbox/u-listbox.harness";
import type { SsrRender } from "../vite.ssr";
import { Page } from "./ssr.u-listbox";

export const render: SsrRender = (url) => ({
	head: generateHydrationScript(),
	html: `<div id="root">${renderToString(() => <Page initial={ssrConfig(url)} />)}</div>`,
});
