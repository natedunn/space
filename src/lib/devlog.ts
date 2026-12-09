import { createServerFn } from "@tanstack/react-start";
import { externalizeLinks } from "./links";
import { type MediaItem, splitMedia } from "./media";

// The devlog lives in Rama, in the "Updates" database, read through Rama's
// Docs API. With an account key (RAMA_API_KEY, a read-only `docs:read` key;
// a Worker secret, and .dev.vars locally) it reads the account directly.
// Without one it falls back to the "Public" folder's share, which anyone with
// the link can read, so the site still works where the key isn't set.
const API_URL = "https://api.rama.sh/v1/docs";
const SHARE_URL = "https://api.rama.sh/v1/docs/shared/aqi33igrsfp4g2k8btjr";
const DATABASE_ID = "kn70kjyw2c78h2r2hqggz6gycs8kqy0y";

// Columns are found by name, so they can be reordered or recreated in Rama.
const COLUMNS = {
	date: "Date",
	/** When it was posted, "YYYY-MM-DDTHH:MM", for order only: Rama's date
	 *  columns hold a day, not a time, so updates on the same day need it.
	 *  Never shown. */
	posted: "Posted",
	status: "Status",
	project: "Project",
	tags: "Tags",
	summary: "Summary",
	link: "Link",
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
	/** The Project option's color in Rama (gray, brown, orange, …). */
	projectColor: string | null;
	tags: string[];
	summary: string | null;
	link: string | null;
};

/** `html` is the body without its images and videos; those are in `media`,
 *  grouped by which ones sit next to each other in the doc. */
export type DevlogPost = DevlogEntry & { html: string; media: MediaItem[][] };

type Column = {
	id: string;
	name: string;
	options?: { name: string; color?: string }[];
};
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
	const key = process.env.RAMA_API_KEY;
	const url = new URL((key ? API_URL : SHARE_URL) + path);
	for (const [name, value] of Object.entries(params))
		url.searchParams.set(name, value);
	const res = await fetch(url, {
		headers: key ? { Authorization: `Bearer ${key}` } : undefined,
		// On Workers, keep a copy at Cloudflare's edge for a minute so visitors
		// don't spend the API's rate limit.
		cf: { cacheTtl: 60, cacheEverything: true },
	} as RequestInit);
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`Rama API ${res.status} for ${url.pathname}`);
	return (await res.json()) as T;
}

type Columns = Record<keyof typeof COLUMNS, string | undefined> & {
	/** Each Project option's color, by option name. */
	projectColors: Map<string, string>;
};

async function columnIds(): Promise<Columns> {
	const db = await rama<{ columns: Column[] }>(`/items/${DATABASE_ID}`);
	const byName = new Map(db?.columns.map((c) => [c.name, c]));
	const project = byName.get(COLUMNS.project);
	return {
		...(Object.fromEntries(
			Object.entries(COLUMNS).map(([key, name]) => [key, byName.get(name)?.id]),
		) as Record<keyof typeof COLUMNS, string | undefined>),
		projectColors: new Map(
			(project?.options ?? []).flatMap((o) => (o.color ? [[o.name, o.color]] : [])),
		),
	};
}

function toEntry(
	item: ApiEntry,
	cols: Columns,
): DevlogEntry {
	const prop = (key: keyof typeof COLUMNS) =>
		cols[key] ? item.properties?.[cols[key]] : undefined;
	const text = (key: keyof typeof COLUMNS) => {
		const v = prop(key);
		return typeof v === "string" && v.trim() ? v : null;
	};
	const tags = prop("tags");
	const project = text("project");
	return {
		id: item.id,
		path: `${item.slug}-${item.id}`,
		title: item.title,
		date: text("date") ?? item.createdAt.slice(0, 10),
		project,
		projectColor: project ? (cols.projectColors.get(project) ?? null) : null,
		tags: Array.isArray(tags) ? (tags as string[]) : [],
		summary: text("summary") ?? (item.excerpt || null),
		link: text("link"),
	};
}

/** Updates per page on the homepage. */
export const PAGE_SIZE = 10;

/** Rama's list cursor is an offset, `o:<n>` in base64. Its API pages by
 *  cursor only, so numbered pages make their own. If Rama changes the
 *  format, the first page still works and later ones fail loudly. */
const offsetCursor = (offset: number) => btoa(`o:${offset}`).replace(/=+$/, "");

/** One page of published updates, newest first, with their full bodies, and
 *  how many there are in all. Pages start at 1. */
export const getDevlog = createServerFn({ method: "GET" })
	.inputValidator((input: { page?: number } | undefined) => ({
		page: Math.max(1, Math.floor(input?.page ?? 1)) || 1,
	}))
	.handler(
		async ({
			data,
		}): Promise<{ posts: DevlogPost[]; total: number; pages: number }> => {
			const cols = await columnIds();
			const params: Record<string, string> = {
				database: DATABASE_ID,
				limit: String(PAGE_SIZE),
				include: "html",
				linkTemplate: LINK_TEMPLATE,
				omitted: "remove",
				order: "desc",
				sort: cols.posted ?? cols.date ?? "createdAt",
			};
			if (cols.status) params[`filter[${cols.status}]`] = PUBLISHED;
			if (data.page > 1) params.cursor = offsetCursor((data.page - 1) * PAGE_SIZE);
			const list = await rama<{ items: ApiEntry[]; total: number }>("/items", params);
			const items = list?.items ?? [];
			const bodies = await Promise.all(items.map(body));
			const total = list?.total ?? items.length;
			return {
				posts: items.map((item, i) => ({
					...toEntry(item, cols),
					...bodies[i],
				})),
				total,
				pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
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
		return { ...entry, ...(await body(item)) };
	});

/** An update's body: its HTML with code blocks highlighted, external links
 *  opening in a new tab, and its images and videos split out. Shiki is loaded only here, on the server, so it
 *  never reaches the browser bundle. */
async function body(item: ApiEntry) {
	const split = splitMedia(item.html ?? "");
	const html = externalizeLinks(split.html);
	const media = split.media;
	if (!html.includes("<pre>")) return { html, media };
	const { highlightHtml } = await import("./highlight.server");
	return {
		html: await highlightHtml(`${item.id}:${item.updatedAt}`, html),
		media,
	};
}

export function formatDate(date: string, style: "short" | "long" = "long") {
	return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
		month: style === "short" ? "short" : "long",
		day: "numeric",
		year: "numeric",
		timeZone: "UTC",
	});
}
