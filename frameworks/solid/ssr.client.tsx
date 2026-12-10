// Browser entry of the server rendered page, see ../vite.ssr.ts
import "../../packages/u-listbox/u-listbox"; // First, so the elements upgrade the server markup before it is hydrated
import { hydrate } from "solid-js/web";
import { ssrConfig } from "../../packages/u-listbox/u-listbox.harness";
import { Page } from "./ssr.u-listbox";

window.ssrHydrate = () =>
	hydrate(
		() => <Page initial={ssrConfig(location.href)} />,
		document.getElementById("root") as HTMLElement,
	);
