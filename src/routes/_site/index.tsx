import { Link, createFileRoute } from "@tanstack/react-router";
import { Tilde } from "../../components/PixelNate";
import { Post } from "../../components/Post";
import { getDevlog } from "../../lib/devlog";

const SOCIALS = [
	{ label: "GitHub", href: "https://github.com/natedunn" },
	{ label: "X", href: "https://x.com/natedunn" },
	{ label: "Bluesky", href: "https://bsky.app/profile/nate.social" },
	{ label: "LinkedIn", href: "https://www.linkedin.com/in/nate-dunn/" },
];

export const Route = createFileRoute("/_site/")({
	validateSearch: (search: Record<string, unknown>): { older?: string } =>
		typeof search.older === "string" ? { older: search.older } : {},
	loaderDeps: ({ search }) => ({ older: search.older }),
	loader: async ({ deps }) =>
		// The page still renders if Rama is down; the updates just don't show.
		getDevlog({ data: { cursor: deps.older } }).catch(() => ({
			posts: [],
			next: null,
		})),
	component: HomePage,
});

function HomePage() {
	const { posts, next } = Route.useLoaderData();
	const { older } = Route.useSearch();

	return (
		<>
			<header>
				<h1 className="hero">
					<span className="tilde-n">
						<Tilde className="tilde" />n
					</span>
					ate is making things on the internet.
				</h1>
				<p>
					I'm Nate Dunn, a product engineer. I design and build software end
					to end, and I post what I'm working on below as I go: what shipped,
					what broke, what I learned.
				</p>
				<p>
					{SOCIALS.map((s, i) => (
						<span key={s.href}>
							{i > 0 && " · "}
							<a href={s.href} rel="me">
								{s.label}
							</a>
						</span>
					))}
				</p>
			</header>

			<hr />

			{older && (
				<p className="meta">
					<Link to="/">← Newest updates</Link>
				</p>
			)}

			{posts.map((post) => (
				<div key={post.id}>
					<Post post={post} />
					<hr />
				</div>
			))}

			{next ? (
				<p>
					<Link to="/" search={{ older: next }}>
						Older updates →
					</Link>
				</p>
			) : (
				posts.length > 0 && <p className="meta">That's everything so far.</p>
			)}

			<footer className="meta">© {new Date().getFullYear()} Nate Dunn</footer>
		</>
	);
}
