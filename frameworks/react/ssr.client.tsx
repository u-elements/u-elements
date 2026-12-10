// Browser entry of the server rendered page, see ../vite.ssr.ts
import "../../packages/u-listbox/u-listbox"; // First, so the elements upgrade the server markup before it is hydrated
import { type ReactNode, StrictMode, useEffect } from "react";
import { hydrateRoot } from "react-dom/client";
import { ssrConfig } from "../../packages/u-listbox/u-listbox.harness";
import { Page } from "./ssr.u-listbox";

// Tells when hydration has committed, as the effect of a parent runs after its children are committed
const Committed = ({
	done,
	children,
}: {
	done(): void;
	children: ReactNode;
}) => {
	useEffect(() => done(), [done]);
	return children;
};

window.ssrHydrate = () =>
	new Promise<void>((resolve) => {
		hydrateRoot(
			document.getElementById("root") as HTMLElement,
			<StrictMode>
				<Committed done={resolve}>
					<Page initial={ssrConfig(location.href)} />
				</Committed>
			</StrictMode>,
			{ onRecoverableError: (error) => console.error(error) }, // Hydration failed, and React rendered everything again in the browser
		);
	});
