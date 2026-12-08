import { createFileRoute, redirect } from "@tanstack/react-router";

// Every update is on the homepage; /log is just a friendly alias.
export const Route = createFileRoute("/_site/log/")({
	beforeLoad: () => {
		throw redirect({ to: "/" });
	},
});
