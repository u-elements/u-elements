import { isBrowser } from "../utils";

const SUPPORT = isBrowser() && !!window.CSS?.highlights;
const RANGES = new WeakMap<Element, AbstractRange[]>(); // The highlighted marks of each listbox, as the highlight is shared by every listbox in the document
const NAME = "mark"; // The name of the highlight, styled with ::highlight(mark)
const MAX = 100; // Marks to highlight at most

/**
 * syncHighlight
 * @description Highlight a text where it is found in the text nodes of the given options, with the CSS Custom Highlight API, for the consumer to style with ::highlight(mark).
 * Painted by the browser without changing the DOM. Nothing is highlighted when there are more than 100 marks, as highlighting then costs more than it helps.
 * Using StaticRange, as the browser does not keep it up to date when the DOM changes, and the highlight is then set again anyway
 * @param self The listbox the options belong to, as its previous marks are replaced
 * @param q The lowercase text to highlight. Empty to only remove the previous marks
 * @param opts The visible options to highlight the text in
 */
export const syncHighlight = (self: Element, q = "", opts?: Set<Element>) => {
	const prev = RANGES.get(self) || [];
	if (!SUPPORT || (!prev.length && !q)) return;

	const next: AbstractRange[] = [];
	const highlight = CSS.highlights.get(NAME) || new Highlight(); // Shared by every listbox, as the consumer styles it by name

	// A mark can run across elements inside an option, but not from one option to the next
	for (const option of (q && opts) || []) {
		const walker = document.createTreeWalker(option, NodeFilter.SHOW_TEXT);
		const nodes: Text[] = [];
		while (walker.nextNode()) nodes.push(walker.currentNode as Text);
		addMatches(nodes, q, next);
		if (next.length > MAX) break;
	}
	if (next.length > MAX) next.length = 0; // Too many to be of help
	for (const range of prev) highlight.delete(range);
	for (const range of next) highlight.add(range);
	if (next.length) CSS.highlights.set(NAME, highlight);
	RANGES.set(self, next);
};

// Every occurrence of the text in the given text nodes, also when it runs from one of them into the next
const addMatches = (nodes: Text[], q: string, ranges: AbstractRange[]) => {
	const raw = nodes.map(({ data }) => data).join("");
	const spaced = raw.replace(/\s+/g, " "); // Spaces and line breaks as one space, like the query, as a <label> can run over several lines in the markup
	const text = spaced.toLowerCase(); // Lowercased as a whole, like the query, as "Σ" is "ς" at the end of a word
	const pos: number[] = []; // The position in the text of each position in the lowercase text, when it differs, as spaces are collapsed and "İ" is 2 characters when lowercase
	const size = q.length;
	let index = 0; // Of the text node reached
	let start = 0; // Where that text node starts in the text

	if (spaced.length !== raw.length || text.length !== spaced.length) {
		const raws: number[] = []; // The position in the text of each position in the spaced text
		for (let i = 0; i <= raw.length; i++)
			if (!/\s/.test(raw[i - 1] || "") || !/\s/.test(raw[i] || ""))
				raws.push(i); // Only the first of a run of spaces
		for (let i = 0; i <= spaced.length; i++)
			for (let j = 0; j < (spaced[i]?.toLowerCase().length || 1); j++)
				pos.push(raws[j ? i + 1 : i]); // A character after the first only ends where the character in the text ends
	}

	// The text node a position is in. The end of a mark can be at the end of a node, but the start of it can not
	const seek = (at: number) => {
		while (start + nodes[index].length < at) start += nodes[index++].length;
		return nodes[index];
	};

	// biome-ignore format: keep the loop readable
	for (let at = text.indexOf(q); at !== -1 && ranges.length <= MAX; at = text.indexOf(q, at + size)) {
		const from = pos[at] ?? at;
		const to = pos[at + size] ?? at + size;
		if (from === to) continue; // Only part of a character that is longer when lowercase
		const startContainer = seek(from + 1);
		const startOffset = from - start;
		const endContainer = seek(to);
		const endOffset = to - start;
		ranges.push(
			new StaticRange({ startContainer, startOffset, endContainer, endOffset }),
		);
	}
};
