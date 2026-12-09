/** An image or video from an update's body, shown in the media rail. */
export type MediaItem = {
	kind: "image" | "video";
	src: string;
	alt: string;
	caption: string | null;
};

// What Rama's Docs API sends for an image or video block (model/docHtml.ts):
// <figure><img src="…" alt="…"><figcaption>…</figcaption></figure>
// <figure><video src="…" controls></video></figure>
// Files are figures too, but hold an <a download>; those stay in the text.
const FIGURE =
	/<figure>(?:<img src="([^"]*)" alt="([^"]*)">|<video src="([^"]*)"[^>]*><\/video>)(?:<figcaption>([\s\S]*?)<\/figcaption>)?<\/figure>/g;

/** Empty paragraphs between two figures don't separate them. */
const GAP = /^(?:\s|<p>(?:<br>)?<\/p>)*$/;

/**
 * Moves an update's images and videos out of its body HTML. Figures that sit
 * next to each other in the doc form one group (a carousel on the site); any
 * text between two figures starts a new group.
 */
export function splitMedia(html: string): {
	html: string;
	media: MediaItem[][];
} {
	const media: MediaItem[][] = [];
	let text = "";
	let last = 0;
	for (const m of html.matchAll(FIGURE)) {
		const between = html.slice(last, m.index);
		const item: MediaItem = m[3]
			? { kind: "video", src: decode(m[3]), alt: "", caption: null }
			: { kind: "image", src: decode(m[1]), alt: decode(m[2]), caption: null };
		if (m[4]) item.caption = decode(m[4]);
		if (media.length > 0 && GAP.test(between))
			media[media.length - 1].push(item);
		else {
			text += between;
			media.push([item]);
		}
		last = m.index + m[0].length;
	}
	return { html: text + html.slice(last), media };
}

/** Rama escapes & < > " ' in attributes and text; React escapes again. */
function decode(s: string) {
	return s
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&amp;/g, "&");
}
