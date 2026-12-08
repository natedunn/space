import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { Post } from "../../../components/Post";
import { getDevlogPost } from "../../../lib/devlog";

// A single update's permalink. The homepage shows every update in full; this
// page is for sharing one.
export const Route = createFileRoute("/_site/log/$entry")({
	loader: async ({ params }) => {
		const post = await getDevlogPost({ data: params.entry }).catch(() => null);
		if (!post) throw notFound();
		return { post };
	},
	head: ({ loaderData }) => ({
		meta: loaderData
			? [
					{ title: `${loaderData.post.title} · nate.space` },
					...(loaderData.post.summary
						? [{ name: "description", content: loaderData.post.summary }]
						: []),
				]
			: [],
	}),
	notFoundComponent: () => (
		<>
			<p className="meta">
				<Link to="/">← nate.space</Link>
			</p>
			<h1 className="entry-title">Update not found</h1>
		</>
	),
	component: PostPage,
});

function PostPage() {
	const { post } = Route.useLoaderData();

	return (
		<>
			<p className="meta">
				<Link to="/">← nate.space</Link>
			</p>
			<Post post={post} standalone />
		</>
	);
}
