import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_site")({
	component: SiteLayout,
});

// Plain, old-internet pages: one left-aligned column, black on white (white on
// black in dark mode), blue links. Styles live under `.site` in styles.css.
function SiteLayout() {
	return (
		<div className="site">
			<Outlet />
		</div>
	);
}
