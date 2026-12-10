// React adapter for the harness pages (see packages/harness.ts): configs live in React state,
// rendered inside StrictMode, and every harness call is flushed synchronously.
// hydrate renders to a string in the browser, which gives the same markup as a server, sets it as the markup, and hydrates it
import { StrictMode, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { createHarness, type Mountable } from "../../packages/harness";

export type Patch<C> = (patch: Partial<C>) => void;
export type HarnessProps<C> = { cfg: C; patch: Patch<C> };
export type CustomElementProps = React.HTMLAttributes<HTMLElement> &
	Record<string, unknown>;

// Typed as a component to allow custom event props and attributes, React still renders the string as a custom element
export const customElement = (tag: string) =>
	tag as unknown as React.ComponentType<CustomElementProps>;

export const mountHarness = <C extends Mountable>(
	defaults: C,
	Component: React.ComponentType<HarnessProps<C>>,
) => {
	let setConfigs: (cfgs: C[]) => void = () => {};
	let patchConfig: (patch: Partial<C>, index: number) => void = () => {};

	let onCommit = () => {};
	function App({ initial = [] }: { initial?: C[] }) {
		const [cfgs, setCfgs] = useState<C[]>(initial);
		useEffect(() => onCommit()); // Tells when hydration has committed
		setConfigs = setCfgs;
		patchConfig = (patch, index) =>
			setCfgs((prev) =>
				prev.map((cfg, i) => (i === index ? { ...cfg, ...patch } : cfg)),
			);

		return cfgs.map((cfg, index) => (
			<Component
				// biome-ignore lint/suspicious/noArrayIndexKey: Instances are positional
				key={index}
				cfg={cfg}
				patch={(patch) => patchConfig(patch, index)}
			/>
		));
	}

	const container = document.getElementById("root") as HTMLElement;
	let root: Root = createRoot(container);
	flushSync(() =>
		root.render(
			<StrictMode>
				<App />
			</StrictMode>,
		),
	);

	createHarness(defaults, {
		render: (cfgs) => flushSync(() => setConfigs(cfgs)),
		update: (patch, index) => flushSync(() => patchConfig(patch, index)),
		hydrate: async (cfgs) => {
			const errors: string[] = [];
			const app = (
				<StrictMode>
					<App initial={cfgs} />
				</StrictMode>
			);
			root.unmount();
			container.innerHTML = renderToString(app); // The custom elements upgrade and render here, before hydration, as when loaded before the framework
			await new Promise<void>((resolve) => {
				onCommit = resolve;
				root = hydrateRoot(container, app, {
					onRecoverableError: (error) =>
						errors.push(String((error as Error)?.message ?? error)), // Hydration failed, and React rendered everything again in the browser
				});
			});
			onCommit = () => {};
			return errors;
		},
	});
};
