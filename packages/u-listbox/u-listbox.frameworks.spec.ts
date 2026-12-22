// Runs the shared suite against the framework harness pages (frameworks/<name>/test.html?component=u-listbox),
// once per framework project, see playwright.config.ts
import { listboxSuite } from "./u-listbox.suite";

listboxSuite();
