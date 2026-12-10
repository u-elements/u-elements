// Browser entry of the server rendered page, see ../vite.ssr.ts
import "../../packages/u-listbox/u-listbox"; // First, so the elements upgrade the server markup before it is hydrated
import "@angular/compiler"; // Must be imported before @angular/core for JIT
import { bootstrapApplication } from "@angular/platform-browser";
import { ssrConfig } from "../../packages/u-listbox/u-listbox.harness";
import { Page, providers } from "./ssr.u-listbox";

window.ssrHydrate = async () => {
	const config = { providers: providers(ssrConfig(location.href)) };
	const app = await bootstrapApplication(Page, config);
	await app.whenStable();
};
