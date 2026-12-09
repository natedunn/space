import { Link, createFileRoute } from "@tanstack/react-router";
import { Tilde } from "../../components/PixelNate";
import { Post } from "../../components/Post";
import { getDevlog } from "../../lib/devlog";
import { EXTERNAL } from "../../lib/links";

const SOCIALS = [
	{ label: "GitHub", href: "https://github.com/natedunn" },
	{ label: "Twitter (X)", href: "https://x.com/natedunn" },
];

export const Route = createFileRoute("/_site/")({
	validateSearch: (search: Record<string, unknown>): { page?: number } => {
		const page = Number(search.page);
		return Number.isInteger(page) && page > 1 ? { page } : {};
	},
	loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
	loader: async ({ deps }) =>
		// The page still renders if Rama is down; the updates just don't show.
		getDevlog({ data: { page: deps.page } }).catch(() => ({
			posts: [],
			total: 0,
			pages: 1,
		})),
	component: HomePage,
});

function HomePage() {
	const { posts, total, pages } = Route.useLoaderData();
	const { page = 1 } = Route.useSearch();

	return (
		<>
			<header className="intro">
				<Tilde className="intro-mark" />
				<div>
					<h1 className="hero">
						nate dunn — product engineer, making things on the internet.
					</h1>
					{total > 0 && (
						<p className="intro-sub">
							posting {total} {total === 1 ? "update" : "updates"} about what i'm
							building
						</p>
					)}
					<p className="intro-links">
						{SOCIALS.map((s, i) => (
							<span key={s.href}>
								{i > 0 && " · "}
								<a href={s.href} {...EXTERNAL} rel="me noopener noreferrer">
									{s.label}
								</a>
							</span>
						))}
					</p>
				</div>
			</header>

			<hr />

			{posts.map((post) => (
				<div key={post.id} className="entry-wrap">
					<Post post={post} />
					<hr />
				</div>
			))}

			{posts.length === 0 && page > 1 && (
				<p className="meta">
					There's no page {page}. <Link to="/">Back to the newest updates</Link>
				</p>
			)}
			{pages > 1 ? (
				<Pager page={page} pages={pages} />
			) : (
				posts.length > 0 && <p className="meta">That's everything so far.</p>
			)}

			<footer className="meta">EOF · © {new Date().getFullYear()} Nate Dunn</footer>
		</>
	);
}

/** Numbered pages: every page when there are few, otherwise the first,
 *  the last and the ones around this one. */
function Pager({ page, pages }: { page: number; pages: number }) {
	const shown = new Set([1, pages, page - 1, page, page + 1]);
	const numbers = Array.from({ length: pages }, (_, i) => i + 1).filter(
		(n) => pages <= 7 || shown.has(n),
	);
	const to = (n: number) => (n > 1 ? { page: n } : {});
	return (
		<nav className="pager" aria-label="Pages">
			{page > 1 ? (
				<Link to="/" search={to(page - 1)} rel="prev">
					← newer
				</Link>
			) : (
				<span aria-hidden="true">← newer</span>
			)}
			{numbers.map((n, i) => (
				<span key={n}>
					{i > 0 && n - numbers[i - 1] > 1 && <span aria-hidden="true">… </span>}
					{n === page ? (
						<span aria-current="page">{n}</span>
					) : (
						<Link to="/" search={to(n)} aria-label={`Page ${n}`}>
							{n}
						</Link>
					)}
				</span>
			))}
			{page < pages ? (
				<Link to="/" search={to(page + 1)} rel="next">
					older →
				</Link>
			) : (
				<span aria-hidden="true">older →</span>
			)}
		</nav>
	);
}
