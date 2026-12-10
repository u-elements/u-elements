import { gotoHarness } from "../suite";
import { test } from "../test";
import { activeTests } from "./suite/active";
import { announcementsTests } from "./suite/announcements";
import { contentTests } from "./suite/content";
import { createContext } from "./suite/context";
import { filterTests } from "./suite/filter";
import { formTests } from "./suite/form";
import { hydrateTests } from "./suite/hydrate";
import { keyboardTests } from "./suite/keyboard";
import { mountTests } from "./suite/mount";
import { pickTests } from "./suite/pick";
import { popoverTests } from "./suite/popover";
import { setupTests } from "./suite/setup";
import { stateTests } from "./suite/state";
import { typeaheadTests } from "./suite/typeahead";
import type { HarnessPatch } from "./u-listbox.harness";

/**
 * Shared test suite for the harness pages (see u-listbox.harness.ts), run against
 * vanilla DOM (u-listbox.spec.ts) and each framework (u-listbox.frameworks.spec.ts).
 * Options are rendered from state, checked and the filter value are bound, and all events
 * are handled with the renderer's event bindings. Pure DOM tests (snapshot, shadow root host,
 * consumer mutations) live in u-listbox.spec.ts.
 *
 * The groups live in ./suite, one file per area, and share the helpers in ./suite/context.ts.
 * A group renders the setups it concerns: with or without popover, button and filter input, see SETUPS in the harness.
 */

export type SuiteOptions = {
	url?: string; // Harness page, relative to the project baseURL
	defaults?: HarnessPatch; // Applied to every render, i.e. { controlled: false } to let the browser manage what is checked
};

export const listboxSuite = ({
	url = "test.html?component=u-listbox",
	defaults = {},
}: SuiteOptions = {}) => {
	test.describe("harness", () => {
		test.beforeEach(({ page }) => gotoHarness(page, url));

		const ctx = createContext(defaults);
		setupTests(ctx);
		activeTests(ctx);
		keyboardTests(ctx);
		typeaheadTests(ctx);
		pickTests(ctx);
		filterTests(ctx);
		popoverTests(ctx);
		announcementsTests(ctx);
		formTests(ctx);
		stateTests(ctx);
		mountTests(ctx);
		contentTests(ctx);
		hydrateTests(ctx);
	});
};
