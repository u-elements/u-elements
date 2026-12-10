// Server entry of the server rendered page, see ../vite.ssr.ts
import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { ssrConfig } from "../../packages/u-listbox/u-listbox.harness";
import type { SsrRender } from "../vite.ssr";
import { Page } from "./ssr.u-listbox";

export const render: SsrRender = (url) => ({
	html: `<div id="root">${renderToString(
		<StrictMode>
			<Page initial={ssrConfig(url)} />
		</StrictMode>,
	)}</div>`,
});
