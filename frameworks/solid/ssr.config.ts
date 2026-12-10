import solid from "vite-plugin-solid";
import { ssrConfig } from "../vite.ssr.ts";

export default ssrConfig(
	import.meta.dirname,
	"/ssr.server.tsx",
	"/ssr.client.tsx",
	{ plugins: [solid({ ssr: true })] }, // Compiles for the server in Node, and to hydrate in the browser
);
