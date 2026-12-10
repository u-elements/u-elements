import { qwikVite } from "@qwik.dev/core/optimizer";
import { ssrConfig } from "../vite.ssr.ts";

export default ssrConfig(
	import.meta.dirname,
	"/ssr.server.tsx",
	"/ssr.client.ts",
	{
		plugins: [
			qwikVite({
				srcDir: "./",
				client: { input: "ssr.u-listbox.tsx" },
				ssr: { input: "ssr.server.tsx" },
			}),
		],
	},
);
