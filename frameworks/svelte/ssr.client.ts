// Browser entry of the server rendered page, see ../vite.ssr.ts
import "../../packages/u-listbox/u-listbox"; // First, so the elements upgrade the server markup before it is hydrated
import { flushSync, hydrate } from "svelte";
import { ssrConfig } from "../../packages/u-listbox/u-listbox.harness";
import Page from "./ssr.u-listbox.svelte";

window.ssrHydrate = () => {
	hydrate(Page, {
		target: document.getElementById("root") as HTMLElement,
		props: { initial: ssrConfig(location.href) },
	});
	flushSync();
};
