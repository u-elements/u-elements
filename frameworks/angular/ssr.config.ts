import { ssrConfig } from "../vite.ssr.ts";
import config from "./vite.config.ts";

// The same JIT setup as the harness pages, also when rendering in Node
export default ssrConfig(
	import.meta.dirname,
	"/ssr.server.ts",
	"/ssr.client.ts",
	config,
);
