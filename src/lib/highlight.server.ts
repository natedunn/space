// Syntax highlighting for devlog code blocks, on the server only: visitors get
// finished HTML with no highlighter script. Kept lean for the Worker: Shiki's
// core, its JavaScript regex engine (no WebAssembly), and a few languages.
import { createHighlighterCore, type HighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

const LANGS = [
	import("@shikijs/langs/typescript"),
	import("@shikijs/langs/tsx"),
	import("@shikijs/langs/javascript"),
	import("@shikijs/langs/json"),
	import("@shikijs/langs/shellscript"),
	import("@shikijs/langs/css"),
	import("@shikijs/langs/html"),
	import("@shikijs/langs/swift"),
	import("@shikijs/langs/sql"),
	import("@shikijs/langs/yaml"),
	import("@shikijs/langs/diff"),
];

// min-light and min-dark: mostly grayscale, with red keywords and blue
// constants. Their purples (function names, and min-dark's plain text) become
// the site's text colors (--site-text in styles.css).
async function recolor(
	theme: Promise<{ default: object }>,
	from: RegExp,
	to: string,
) {
	return JSON.parse(JSON.stringify((await theme).default).replace(from, to));
}

let highlighter: Promise<HighlighterCore> | undefined;
function getHighlighter() {
	highlighter ??= createHighlighterCore({
		themes: [
			recolor(import("@shikijs/themes/min-light"), /#6f42c1/gi, "#111111"),
			recolor(import("@shikijs/themes/min-dark"), /#b392f0/gi, "#e4e4e4"),
		],
		langs: LANGS,
		engine: createJavaScriptRegexEngine(),
	});
	return highlighter;
}

// Highlighted bodies, by update id and last edit, so each update is
// highlighted once per edit per Worker instance, not on every request.
const MAX_CACHED = 200;
const cache = new Map<string, string>();

/** Rama's code blocks (`<pre><code class="language-x">`), highlighted and
 *  labelled with their language. Unknown languages keep plain text. */
export async function highlightHtml(key: string, html: string) {
	const hit = cache.get(key);
	if (hit !== undefined) return hit;

	let out = html;
	if (html.includes("<pre>")) {
		const hl = await getHighlighter();
		const loaded = new Set(hl.getLoadedLanguages());
		out = html.replace(
			/<pre><code(?: class="language-([\w+#.-]+)")?>([\s\S]*?)<\/code><\/pre>/g,
			(block, lang: string | undefined, escaped: string) => {
				const label = lang
					? `<span class="code-lang" aria-hidden="true">${lang}</span>`
					: "";
				if (!lang || !loaded.has(lang)) {
					return `<div class="code-block">${label}${block}</div>`;
				}
				const code = hl.codeToHtml(unescapeHtml(escaped), {
					lang,
					themes: { light: "min-light", dark: "min-dark" },
					// Colors become CSS variables; styles.css picks light or dark.
					defaultColor: false,
				});
				return `<div class="code-block">${label}${code}</div>`;
			},
		);
	}

	if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value!);
	cache.set(key, out);
	return out;
}

// Rama escapes exactly these four (model/docHtml.ts, escapeHtml).
function unescapeHtml(s: string) {
	return s
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&amp;/g, "&");
}
