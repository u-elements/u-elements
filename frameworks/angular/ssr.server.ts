// Server entry of the server rendered page, see ../vite.ssr.ts
import "@angular/compiler"; // Must be imported before @angular/core for JIT
import { bootstrapApplication } from "@angular/platform-browser";
import {
	provideServerRendering,
	renderApplication,
} from "@angular/platform-server";
import { ssrConfig } from "../../packages/u-listbox/u-listbox.harness";
import type { SsrRender } from "../vite.ssr";
import { Page, providers } from "./ssr.u-listbox";

Object.assign(globalThis, { ngServerMode: true }); // Set by the Angular CLI when it builds for the server. Without it, the providers for hydration are set up as in the browser

export const render: SsrRender = async (url) => {
	const config = {
		providers: [...providers(ssrConfig(url)), provideServerRendering()],
	};
	const html = await renderApplication(
		(context) => bootstrapApplication(Page, config, context),
		{
			document: "<app-root></app-root>",
			url: `http://localhost${url}`,
			allowedHosts: ["localhost"], // Angular only renders for the hosts it is told to
		},
	);
	return { html: html.replace(/^[\s\S]*<body[^>]*>|<\/body>[\s\S]*$/g, "") }; // Only what is in <body>: the page, and the state Angular hydrates from
};
