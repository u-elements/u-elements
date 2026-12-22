import { ssrConfig } from "../vite.ssr.ts";
import config from "./vite.config.ts";

export default ssrConfig(
	import.meta.dirname,
	"/ssr.server.ts",
	"/ssr.client.ts",
	config,
);
