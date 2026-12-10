import { basename, resolve } from "node:path";
import type { Plugin, UserConfig } from "vite";
import { frameworkConfig } from "./vite.shared.ts";

// What the server entry of a framework (frameworks/<name>/ssr.server.*) exports as render: the markup of the page at the url, rendered in Node
export type SsrRender = (url: string) => SsrResult | Promise<SsrResult>;
export type SsrResult = { head?: string; html: string }; // html is set directly in <body>, as Angular looks for its own marker there

// Serves / as the page rendered in Node by the server entry, with the browser entry (ssr.client.*) after it.
// The browser entry defines the elements first, so they upgrade the server markup, and only hydrates when the test calls window.ssrHydrate
const ssr = (entry: string, client: string): Plugin => ({
	name: "u-elements-ssr",
	configureServer(server) {
		server.middlewares.use(async (req, res, next) => {
			const url = req.url || "/";
			if (url.split("?")[0] !== "/") return next();
			try {
				const mod = await server.ssrLoadModule(entry);
				const { head = "", html } = await (mod.render as SsrRender)(url);
				const page = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>u-elements server rendered page</title>
    ${head}
  </head>
  <body>
    ${html}
    <script type="module" src="${client}"></script>
  </body>
</html>`;
				res.setHeader("Content-Type", "text/html");
				res.end(await server.transformIndexHtml(url, page));
			} catch (error) {
				server.ssrFixStacktrace(error as Error);
				next(error);
			}
		});
	},
});

// Config for the server rendered page of a framework folder, see playwright.ssr.config.ts.
// With its own cache, as it can run next to the dev server of the harness pages of the same folder
export const ssrConfig = (
	root: string,
	entry: string,
	client: string,
	config: UserConfig = {},
): UserConfig =>
	frameworkConfig(root, {
		...config,
		cacheDir: resolve(root, `../../node_modules/.vite/${basename(root)}-ssr`),
		plugins: [...(config.plugins || []), ssr(entry, client)],
	});
