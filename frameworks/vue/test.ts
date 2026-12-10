// Entry for the harness pages, see frameworks/entry.ts: test.html?component=<tag> mounts ./test.<tag>.vue
import type { Component } from "vue";
import { loadHarness } from "../entry";
import { mountHarness } from "./harness";

loadHarness(import.meta.glob("./test.u-*.vue"), (mod) =>
	mountHarness((mod as { default: Component }).default),
);
