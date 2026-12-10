import { svelte } from "@sveltejs/vite-plugin-svelte";
import { ssrConfig } from "../vite.ssr.ts";

export default ssrConfig(
	import.meta.dirname,
	"/ssr.server.ts",
	"/ssr.client.ts",
	{ plugins: [svelte()] },
);
