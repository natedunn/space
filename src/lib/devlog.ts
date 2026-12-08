import { createServerFn } from "@tanstack/react-start";

// The devlog lives in Rama, in the "Updates" database of the shared "Public"
// folder, and is read through Rama's shared Docs API. Both ids are public: the
// share is readable by anyone with the link.
const SHARE_URL = "https://api.rama.sh/shared/aqi33igrsfp4g2k8btjr";
const DATABASE_ID = "kn70kjyw2c78h2r2hqggz6gycs8kqy0y";

// Columns are found by name, so they can be reordered or recreated in Rama.
const COLUMNS = {
	date: "Date",
	status: "Status",
	project: "Project",
	tags: "Tags",
	summary: "Summary",
	link: "Link",
	cover: "Cover",
} as const;

/** Only entries with this Status reach the site. The share is public, so a
 *  draft is still readable through the API; it just isn't listed here. */
const PUBLISHED = "Published";

/** Cross-links between updates become site links. */
const LINK_TEMPLATE = "/log/{slug}-{id}";

export type DevlogEntry = {
	id: string;
	/** `<slug>-<id>`: the path segment under /log. */
	path: string;
	title: string;
	date: string;
	project: string | null;
	tags: string[];
	summary: string | null;
	link: string | null;
	cover: { url: string; name: string } | null;
};

export type DevlogPost = DevlogEntry & { html: string };

type Column = { id: string; name: string };
type ApiFile = { name: string; url: string; contentType: string };
type ApiEntry = {
	id: string;
	slug: string;
	title: string;
	createdAt: string;
	updatedAt: string;
	databaseId?: string;
	html?: string;
	excerpt?: string;
	properties?: Record<string, unknown>;
};

async function rama<T>(path: string, params: Record<string, string> = {}) {
	const url = new URL(SHARE_URL + path);
	for (const [key, value] of Object.entries(params))
		url.searchParams.set(key, value);
	const res = await fetch(url, {
		// On Workers, keep a copy at Cloudflare's edge so visitors don't spend
		// the share's rate limit (30/min per IP, 120 uncached/min).
		cf: { cacheTtl: 60, cacheEverything: true },
	} as RequestInit);
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`Rama API ${res.status} for ${url.pathname}`);
	return (await res.json()) as T;
}

async function columnIds() {
	const db = await rama<{ columns: Column[] }>(`/items/${DATABASE_ID}`);
	const byName = new Map(db?.columns.map((c) => [c.name, c.id]));
	return Object.fromEntries(
		Object.entries(COLUMNS).map(([key, name]) => [key, byName.get(name)]),
	) as Record<keyof typeof COLUMNS, string | undefined>;
}

function toEntry(
	item: ApiEntry,
	cols: Record<keyof typeof COLUMNS, string | undefined>,
): DevlogEntry {
	const prop = (key: keyof typeof COLUMNS) =>
		cols[key] ? item.properties?.[cols[key]] : undefined;
	const text = (key: keyof typeof COLUMNS) => {
		const v = prop(key);
		return typeof v === "string" && v.trim() ? v : null;
	};
	const tags = prop("tags");
	const files = prop("cover");
	const cover = Array.isArray(files)
		? (files as ApiFile[]).find((f) => f.contentType?.startsWith("image/"))
		: undefined;
	return {
		id: item.id,
		path: `${item.slug}-${item.id}`,
		title: item.title,
		date: text("date") ?? item.createdAt.slice(0, 10),
		project: text("project"),
		tags: Array.isArray(tags) ? (tags as string[]) : [],
		summary: text("summary") ?? (item.excerpt || null),
		link: text("link"),
		cover: cover ? { url: cover.url, name: cover.name } : null,
	};
}

/** Published updates, newest first, with their full bodies. `cursor` comes
 *  from a previous page's `next`. */
export const getDevlog = createServerFn({ method: "GET" })
	.inputValidator(
		(input: { limit?: number; cursor?: string } | undefined) => ({
			limit: Math.min(Math.max(input?.limit ?? 10, 1), 100),
			cursor: input?.cursor,
		}),
	)
	.handler(
		async ({
			data,
		}): Promise<{ posts: DevlogPost[]; next: string | null }> => {
			const cols = await columnIds();
			const params: Record<string, string> = {
				database: DATABASE_ID,
				limit: String(data.limit),
				include: "html",
				linkTemplate: LINK_TEMPLATE,
				omitted: "remove",
				order: "desc",
				sort: cols.date ?? "createdAt",
			};
			if (cols.status) params[`filter[${cols.status}]`] = PUBLISHED;
			if (data.cursor) params.cursor = data.cursor;
			const list = await rama<{ items: ApiEntry[]; nextCursor: string | null }>(
				"/items",
				params,
			);
			const items = list?.items ?? [];
			const bodies = await Promise.all(items.map(bodyHtml));
			return {
				posts: items.map((item, i) => ({
					...toEntry(item, cols),
					html: bodies[i],
				})),
				next: list?.nextCursor ?? null,
			};
		},
	);

export const getDevlogPost = createServerFn({ method: "GET" })
	.inputValidator((path: string) => {
		// Ids are letters and digits, so the id is whatever follows the last "-".
		const id = path.split("-").pop() ?? "";
		if (!/^[a-z0-9]+$/i.test(id)) throw new Error("Bad update id");
		return id;
	})
	.handler(async ({ data: id }): Promise<DevlogPost | null> => {
		const [cols, item] = await Promise.all([
			columnIds(),
			rama<ApiEntry & { type: string }>(`/items/${id}`, {
				include: "html",
				linkTemplate: LINK_TEMPLATE,
				omitted: "remove",
			}),
		]);
		if (!item || item.type !== "entry" || item.databaseId !== DATABASE_ID)
			return null;
		const entry = toEntry(item, cols);
		if (cols.status && item.properties?.[cols.status] !== PUBLISHED)
			return null;
		return { ...entry, html: await bodyHtml(item) };
	});

/** An update's body HTML, with its code blocks highlighted. Shiki is loaded
 *  only here, on the server, so it never reaches the browser bundle. */
async function bodyHtml(item: ApiEntry) {
	const html = item.html ?? "";
	if (!html.includes("<pre>")) return html;
	const { highlightHtml } = await import("./highlight.server");
	return highlightHtml(`${item.id}:${item.updatedAt}`, html);
}

export function formatDate(date: string, style: "short" | "long" = "long") {
	return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
		month: style === "short" ? "short" : "long",
		day: "numeric",
		year: "numeric",
		timeZone: "UTC",
	});
}
