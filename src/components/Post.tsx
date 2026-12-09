import { Link } from "@tanstack/react-router";
import type { DevlogPost } from "../lib/devlog";
import { EXTERNAL, isExternal } from "../lib/links";
import { MediaCarousel, MediaFigure } from "./Media";

/** One devlog update, in full, styled like a commit: an ISO date and the
 *  project (marked with its color from Rama) lead, the title is a plain
 *  description of what changed, and the tags close it. The date links to the
 *  update's own page, except on that page. Its images and videos sit in a
 *  rail to the right of the text (below it on narrow screens); ones that are
 *  next to each other in the doc share a carousel. */
export function Post({
	post,
	standalone = false,
}: {
	post: DevlogPost;
	standalone?: boolean;
}) {
	const Title = standalone ? "h1" : "h2";
	const date = <time dateTime={post.date}>{post.date}</time>;
	return (
		<article id={post.id} className="entry">
			<div className="entry-text">
				<p className="entry-meta">
					{standalone ? (
						date
					) : (
						<Link to="/log/$entry" params={{ entry: post.path }}>
							{date}
						</Link>
					)}
					{post.project && (
						<span className="entry-project" data-color={post.projectColor ?? undefined}>
							{post.project}
						</span>
					)}
				</p>
				<Title className="entry-title">{post.title}</Title>
				{post.html ? (
					<div
						className="post-body"
						// Rama renders this HTML from its own document model and escapes
						// all text, and only the owner writes to the database.
						dangerouslySetInnerHTML={{ __html: post.html }}
					/>
				) : (
					post.summary && (
						<div className="post-body">
							<p>{post.summary}</p>
						</div>
					)
				)}
				{post.link && (
					<p>
						<a href={post.link} {...(isExternal(post.link) ? EXTERNAL : {})}>
							{linkLabel(post.link)}
						</a>
					</p>
				)}
				{post.tags.length > 0 && (
					<p className="entry-tags">{post.tags.map((t) => `#${t}`).join(" ")}</p>
				)}
			</div>
			{post.media.length > 0 && (
				<div className="entry-media">
					{post.media.map((group, i) =>
						group.length > 1 ? (
							<MediaCarousel key={i} items={group} />
						) : (
							<MediaFigure key={i} item={group[0]} />
						),
					)}
				</div>
			)}
		</article>
	);
}

function linkLabel(url: string) {
	try {
		const { hostname, pathname } = new URL(url);
		const host = hostname.replace(/^www\./, "");
		const path = pathname.replace(/\/$/, "");
		// GitHub links go without the host: natedunn/rama/pull/91.
		if (host === "github.com") return path.slice(1);
		return `${host}${path}`;
	} catch {
		return url;
	}
}
