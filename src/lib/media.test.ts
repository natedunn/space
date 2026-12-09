import { describe, expect, it } from "vitest";
import { splitMedia } from "./media";

// What Rama's Docs API sends for media blocks (model/docHtml.ts).
const img = (src: string, caption = "") =>
	`<figure><img src="${src}" alt="${caption || "shot.png"}">${caption ? `<figcaption>${caption}</figcaption>` : ""}</figure>`;
const vid = (src: string) => `<figure><video src="${src}" controls></video></figure>`;

describe("splitMedia", () => {
	it("leaves a body without media alone", () => {
		const html = "<ul><li>One</li></ul><p>Two</p>";
		expect(splitMedia(html)).toEqual({ html, media: [] });
	});

	it("groups figures that sit next to each other", () => {
		const out = splitMedia(
			`<p>A</p>${img("/1", "One")}${img("/2")}<p></p>${vid("/3")}<p>B</p>${img("/4")}`,
		);
		expect(out.html).toBe("<p>A</p><p>B</p>");
		expect(out.media.map((g) => g.map((m) => m.src))).toEqual([
			["/1", "/2", "/3"],
			["/4"],
		]);
		expect(out.media[0][0]).toEqual({
			kind: "image",
			src: "/1",
			alt: "One",
			caption: "One",
		});
		expect(out.media[0][2]).toMatchObject({ kind: "video", caption: null });
	});

	it("starts a new group after text", () => {
		const out = splitMedia(`${img("/1")}${img("/2")}<p>x</p>${img("/3")}${img("/4")}`);
		expect(out.media.map((g) => g.length)).toEqual([2, 2]);
		expect(out.html).toBe("<p>x</p>");
	});

	it("keeps files in the text, and they separate groups", () => {
		const file = `<figure><a href="/f.pdf" download>f.pdf</a></figure>`;
		const out = splitMedia(`${img("/1")}${file}${img("/2")}`);
		expect(out.html).toBe(file);
		expect(out.media.length).toBe(2);
	});

	it("unescapes urls and captions", () => {
		const out = splitMedia(img("/a?x=1&amp;y=2", "Tom &amp; &quot;Jerry&quot;"));
		expect(out.media[0][0]).toMatchObject({
			src: "/a?x=1&y=2",
			caption: 'Tom & "Jerry"',
		});
	});
});
