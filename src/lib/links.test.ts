import { describe, expect, it } from "vitest";
import { externalizeLinks, isExternal } from "./links";

describe("isExternal", () => {
	it("is true only for other hosts over http(s)", () => {
		expect(isExternal("https://github.com/natedunn")).toBe(true);
		expect(isExternal("http://example.com")).toBe(true);
		expect(isExternal("https://nate.space/log/x")).toBe(false);
		expect(isExternal("/log/x-1")).toBe(false);
		expect(isExternal("#top")).toBe(false);
		expect(isExternal("mailto:a@b.c")).toBe(false);
	});
});

describe("externalizeLinks", () => {
	it("opens external links in a new tab", () => {
		expect(externalizeLinks(`<p><a href="https://x.com/a?b=1&amp;c=2">x</a></p>`)).toBe(
			`<p><a href="https://x.com/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">x</a></p>`,
		);
	});
	it("leaves site links, downloads and set targets alone", () => {
		const html = `<a href="/log/a-1">a</a><a href="https://f.io/f.pdf" download>f</a><a href="https://y.com" target="_self">y</a>`;
		expect(externalizeLinks(html)).toBe(html);
	});
});
