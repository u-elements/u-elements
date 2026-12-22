import { defineConfig, devices } from "@playwright/test";
import type { Framework, TestOptions } from "./packages/test";

// Server rendered pages, each rendered in Node by its own Vite dev server (see frameworks/vite.ssr.ts).
// Separate from playwright.config.ts, so npm test never starts these servers, and one framework failing to render never stops the others
const FRAMEWORKS: Partial<Record<Framework, number>> = {
	svelte: 5281,
	solid: 5282,
	angular: 5283,
	qwik: 5284,
	react: 5285,
	vue: 5286,
	preact: 5287,
};
const SPECS = /\.ssr\.ts$/; // Not *.spec.ts, so playwright.config.ts never picks them up
const title = (name: string) => name[0].toUpperCase() + name.slice(1);

// Only start the servers of the projects asked for, i.e. npm run test:ssr:angular. Read from the arguments, as a config is not told which projects run
const only = process.argv
	.filter((arg) => arg.startsWith("--project="))
	.map((arg) => arg.slice(10).toLowerCase());
const servers = Object.entries(FRAMEWORKS).filter(
	([name]) => !only.length || only.includes(name),
);

export default defineConfig<TestOptions>({
	testDir: "./packages",
	testMatch: SPECS,
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	reporter: "list", // Not html, to keep the report of npm test
	projects: Object.entries(FRAMEWORKS).map(([name, port]) => ({
		name: title(name),
		use: {
			...devices["Desktop Chrome"],
			baseURL: `http://127.0.0.1:${port}`,
			framework: name as Framework,
		},
	})),
	webServer: servers.map(([name, port]) => ({
		command: `npx vite --config=frameworks/${name}/ssr.config.ts --host --port ${port} --strictPort`,
		url: `http://127.0.0.1:${port}/`,
		reuseExistingServer: !process.env.CI,
		env: { PLAYWRIGHT: "1" }, // Tells the Vite configs to disable file watching, see frameworks/vite.shared.ts
	})),
});
