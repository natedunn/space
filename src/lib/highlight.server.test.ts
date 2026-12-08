import { describe, expect, it } from "vitest";
import { highlightHtml } from "./highlight.server";

// What Rama's Docs API sends for a code block (model/docHtml.ts).
const block = (lang: string | null, code: string) =>
	`<pre><code${lang ? ` class="language-${lang}"` : ""}>${code}</code></pre>`;

describe("highlightHtml", () => {
	it("highlights a known language and labels it", async () => {
		const out = await highlightHtml(
			"ts",
			`<p>Hi</p>${block("typescript", "const a = &quot;x&quot; &amp;&amp; b &lt; 1;")}`,
		);
		expect(out).toContain("<p>Hi</p>");
		expect(out).toContain('<span class="code-lang" aria-hidden="true">typescript</span>');
		expect(out).toContain('class="shiki');
		expect(out).toContain("--shiki-light:");
		expect(out).toContain("--shiki-dark:");
		// The code round-trips: Rama's escaping is undone, then Shiki re-escapes.
		const text = out.replace(/<[^>]+>/g, "");
		expect(text).toContain('const a = "x" &#x26;&#x26; b &#x3C; 1;');
	});

	it("handles the languages Rama emits for common fences", async () => {
		const out = await highlightHtml("bash", block("bash", "npx wrangler deploy"));
		expect(out).toContain('class="shiki');
	});

	it("labels but leaves unknown languages as plain text", async () => {
		const html = block("brainfuck", "+[--&gt;]");
		const out = await highlightHtml("bf", html);
		expect(out).toBe(
			`<div class="code-block"><span class="code-lang" aria-hidden="true">brainfuck</span>${html}</div>`,
		);
	});

	it("wraps blocks with no language without a label", async () => {
		const html = block(null, "plain");
		expect(await highlightHtml("none", html)).toBe(`<div class="code-block">${html}</div>`);
	});

	it("caches by key", async () => {
		const first = await highlightHtml("same", block("json", "{}"));
		expect(await highlightHtml("same", "<p>changed</p>")).toBe(first);
	});
});
