// Vue adapter for the harness pages (see packages/harness.ts): configs live in reactive state,
// mutated in place and awaited with nextTick.
// hydrate renders to a string in the browser, which gives the same markup as a server, sets it as the markup, and hydrates it
import {
	type App,
	type Component,
	createApp,
	createSSRApp,
	nextTick,
	reactive,
} from "vue";
import { renderToString } from "vue/server-renderer";
import { createHarness, type Mountable } from "../../packages/harness";

const SELECTOR = "#app";
let app: App | undefined;
let root: Component | undefined;
let state: { cfgs: Mountable[] } | undefined; // One per page, so the app rendered to a string and the hydrated app read the same configs

// Mounts the component of the harness page, see test.ts
export const mountHarness = (component: Component) => {
	root = component;
	app = createApp(component);
	app.mount(SELECTOR);
};

const hydrate = async (cfgs: Mountable[]) => {
	const errors: string[] = [];
	const container = document.querySelector(SELECTOR) as HTMLElement;
	if (!root || !state) throw new Error("The harness is not mounted");
	app?.unmount();
	state.cfgs = cfgs;
	container.innerHTML = await renderToString(createSSRApp(root)); // The custom elements upgrade and render here, before hydration, as when loaded before the framework
	app = createSSRApp(root);
	app.config.warnHandler = (msg) =>
		/hydration/i.test(msg) ? errors.push(msg) : console.warn(msg); // Mismatches are warned through the app, and only summed up on the console
	app.mount(container);
	await nextTick();
	return errors;
};

export const harnessState = <C extends Mountable>(defaults: C) => {
	if (state) return state as unknown as { cfgs: C[] };
	const next = reactive({ cfgs: [] }) as unknown as { cfgs: C[] }; // Reactive typing unwraps refs, which the configs never hold
	state = next;

	createHarness(defaults, {
		render: async (cfgs) => {
			next.cfgs = cfgs;
			await nextTick();
		},
		update: async (patch, index) => {
			Object.assign(next.cfgs[index], patch);
			await nextTick();
		},
		hydrate: (cfgs) => hydrate(cfgs),
	});

	return next;
};
