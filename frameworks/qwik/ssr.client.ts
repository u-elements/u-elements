// Browser entry of the server rendered page, see ../vite.ssr.ts
import "../../packages/u-listbox/u-listbox"; // First, so the elements upgrade the server markup before Qwik resumes
import "@qwik.dev/core/qwikloader.js";

window.ssrHydrate = () => {}; // Nothing to hydrate, as Qwik resumes from the server markup on the first event
