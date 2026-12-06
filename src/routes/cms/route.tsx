import { useAuthActions } from "@convex-dev/auth/react";
import { Navigate, Outlet, createFileRoute } from "@tanstack/react-router";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Button } from "../../components/ui/button";

export const Route = createFileRoute("/cms")({
	component: RouteComponent,
});

// The session lives in the browser, so this gate runs on the client and only
// decides what to show. The Convex functions enforce access themselves, which
// is why nothing private may be loaded for this route on the server.
function RouteComponent() {
	const { isLoading, isAuthenticated } = useConvexAuth();
	const { signOut } = useAuthActions();
	const isOwner = useQuery(api.users.isOwner, isAuthenticated ? {} : "skip");

	if (!isLoading && !isAuthenticated) {
		return <Navigate to="/signin" replace />;
	}

	if (isOwner === undefined) {
		return null;
	}

	if (!isOwner) {
		return <Navigate to="/" replace />;
	}

	return (
		<div>
			<div className="flex items-center justify-between">
				<div>CMS dashboard here</div>
				<Button variant="ghost" size="sm" onClick={() => void signOut()}>
					Sign out
				</Button>
			</div>
			<Outlet />
		</div>
	);
}
