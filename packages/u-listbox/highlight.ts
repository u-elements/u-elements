import { IS_BROWSER, LINE_BREAKS } from "../utils";

const SUPPORT = IS_BROWSER && !!window.CSS?.highlights;
const RANGES = new WeakMap<Element, AbstractRange[]>(); // The highlighted marks of each listbox, as the highlight is shared by every listbox in the document
const NAME = "mark"; // The name of the highlight, styled with ::highlight(mark)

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
	scan: for (const option of (q && opts) || []) {
		const raw = option.textContent || "";
		const spaced = raw.replace(LINE_BREAKS, " "); // A line break and the spaces around it as one space, like the text the query is matched to, as a <label> can run over several lines in the markup
		const text = spaced.toLowerCase(); // Lowercased as a whole, like the query, as "Σ" is "ς" at the end of a word
		let at = text.indexOf(q);
		if (at === -1) continue; // Only walk the text nodes of options that match

		const shift = spaced.length !== raw.length || text.length !== spaced.length;
		const pos = shift ? getPositions(raw) : [];
		const walker = document.createTreeWalker(option, NodeFilter.SHOW_TEXT);
		let node = walker.nextNode() as Text; // The text node reached
		let start = 0; // Where that text node starts in the text

		// The text node a position is in. The end of a mark can be at the end of a node, but the start of it can not
		const seek = (to: number) => {
			while (start + node.length < to) {
				start += node.length;
				node = walker.nextNode() as Text;
			}
			return node;
		};

		for (; at !== -1; at = text.indexOf(q, at + q.length)) {
			const from = pos[at] ?? at;
			const to = pos[at + q.length] ?? at + q.length;
			if (from === to) continue; // Only part of a character that is longer when lowercase
			const range = new StaticRange({
				startContainer: seek(from + 1),
				startOffset: from - start,
				endContainer: seek(to),
				endOffset: to - start,
			});
			if (next.push(range) > 100) {
				next.length = 0; // Too many to be of help
				break scan;
			}
		}
	}
	for (const range of prev) highlight.delete(range);
	for (const range of next) highlight.add(range);
	if (next.length) CSS.highlights.set(NAME, highlight);
	RANGES.set(self, next);
};

// The position in the text of each position in the lowercase text, as line breaks are collapsed and "İ" is 2 characters when lowercase
const BREAK = /\s*[\r\n]\s*/y; // Sticky, to match a line break and the spaces around it from where the whitespace starts
const getPositions = (raw: string, pos: number[] = []) => {
	for (let i = 0; i < raw.length; i++) {
		BREAK.lastIndex = i;
		if (BREAK.test(raw)) {
			pos.push(i); // The whole run is one space
			i = BREAK.lastIndex - 1;
			continue;
		}
		for (let j = 0; j < raw[i].toLowerCase().length; j++)
			pos.push(j ? i + 1 : i); // A character after the first only ends where the character in the text ends
	}
	pos.push(raw.length);
	return pos;
};
