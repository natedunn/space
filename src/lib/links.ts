/** The site's own hosts; links to them stay in the tab. */
const OWN_HOSTS = new Set(["nate.space", "www.nate.space"]);

/** Whether a link leaves the site: an absolute http(s) URL to another host. */
export function isExternal(href: string) {
	try {
		const { protocol, hostname } = new URL(href);
		return (protocol === "http:" || protocol === "https:") && !OWN_HOSTS.has(hostname);
	} catch {
		// Relative links ("/log/…", "#x") don't parse without a base: they're ours.
		return false;
	}
}

/** Props for an <a> to an external page: a new tab, without the opener. */
export const EXTERNAL = { target: "_blank", rel: "noopener noreferrer" } as const;

const ANCHOR = /<a\b([^>]*)>/g;
const HREF = /\shref="([^"]*)"/;

/** Makes an update body's external links open in a new tab. Links that
 *  already say where to open, or are downloads, are left alone. */
export function externalizeLinks(html: string) {
	return html.replace(ANCHOR, (tag, attrs: string) => {
		const href = HREF.exec(attrs)?.[1].replaceAll("&amp;", "&");
		if (!href || !isExternal(href) || /\s(target|download)\b/.test(attrs)) return tag;
		return `<a${attrs} target="_blank" rel="noopener noreferrer">`;
	});
}
