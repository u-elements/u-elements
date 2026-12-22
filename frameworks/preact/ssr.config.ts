import { ssrConfig } from "../vite.ssr.ts";
import config from "./vite.config.ts";

export default ssrConfig(
	import.meta.dirname,
	"/ssr.server.tsx",
	"/ssr.client.tsx",
	config,
);
