// Server entry of the server rendered page, see ../vite.ssr.ts
import { renderToString } from "preact-render-to-string";
import { ssrConfig } from "../../packages/u-listbox/u-listbox.harness";
import type { SsrRender } from "../vite.ssr";
import { Page } from "./ssr.u-listbox";

export const render: SsrRender = (url) => ({
	html: `<div id="root">${renderToString(<Page initial={ssrConfig(url)} />)}</div>`,
});
