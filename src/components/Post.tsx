import { Link } from "@tanstack/react-router";
import { type DevlogPost, formatDate } from "../lib/devlog";

/** One devlog update, in full, styled like a release note: the date leads,
 *  the title is a plain description of what changed. The date links to the
 *  update's own page, except on that page. */
export function Post({
	post,
	standalone = false,
}: {
	post: DevlogPost;
	standalone?: boolean;
}) {
	const Title = standalone ? "h1" : "h2";
	const date = <time dateTime={post.date}>{formatDate(post.date)}</time>;
	return (
		<article id={post.id}>
			<p className="meta entry-meta">
				{standalone ? (
					date
				) : (
					<Link to="/log/$entry" params={{ entry: post.path }}>
						{date}
					</Link>
				)}
				{post.project && <> · {post.project}</>}
				{post.tags.length > 0 && <> · {post.tags.join(", ")}</>}
			</p>
			<Title className="entry-title">{post.title}</Title>
			{post.cover && <img className="cover" src={post.cover.url} alt="" />}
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
					<a href={post.link}>{linkLabel(post.link)}</a>
				</p>
			)}
		</article>
	);
}

function linkLabel(url: string) {
	try {
		const { hostname, pathname } = new URL(url);
		return `${hostname.replace(/^www\./, "")}${pathname.replace(/\/$/, "")}`;
	} catch {
		return url;
	}
}
