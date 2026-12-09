#!/usr/bin/env sh
# `pnpm dev`: this checkout's own local Convex backend, plus the app through
# Portless at https://nate-space.localhost:1355 (main checkout) or
# https://<worktree>.nate-space.localhost:1355 (any other worktree). Each
# checkout has its own URL, ports and data, so several can run at once, and
# sign-in works in all of them through the dev gateway. See docs/local-dev.md.
set -eu

root="$(git rev-parse --show-toplevel)"
main="$(git worktree list --porcelain | head -1 | cut -d' ' -f2-)"
cd "$root"

if [ "$root" = "$main" ]; then
	name=nate-space
	cloud=3280
else
	# Named after the branch without its prefix (t3/foo → foo), or the folder
	# on a detached HEAD. Ports stay tied to the folder, so a rename only moves
	# the URL; dev-seed.sh points SITE_URL at it on the next run.
	branch="$(git rev-parse --abbrev-ref HEAD)"
	[ "$branch" != HEAD ] || branch="$(basename "$root")"
	label="$(printf '%s' "${branch##*/}" | tr '[:upper:]' '[:lower:]' | sed 's/[^a-z0-9-]/-/g; s/--*/-/g; s/^-//' | cut -c 1-50 | sed 's/-$//')"
	name="$label.nate-space"
	# Stable per worktree, in a band clear of Portless (4000-4999), the other
	# projects' backends (20000-31999) and the OS's ephemeral ports (49152+).
	cloud=$((32000 + $(printf '%s' "$root" | cksum | cut -d' ' -f1) % 6000 * 2))
fi
site=$((cloud + 1))

export PORTLESS_PORT="${PORTLESS_PORT:-1355}"
url="https://$name.localhost:$PORTLESS_PORT"

[ -d node_modules ] || pnpm install --frozen-lockfile

# Worker secrets for local dev (RAMA_API_KEY) live in .dev.vars, which git
# ignores. A new worktree takes the main checkout's.
if [ ! -f .dev.vars ] && [ "$root" != "$main" ] && [ -f "$main/.dev.vars" ]; then
	cp "$main/.dev.vars" .dev.vars
	chmod 600 .dev.vars
	echo "dev: copied .dev.vars from the main checkout"
fi

# Give .env.local its final values up front. Convex would otherwise write them
# once its backend is up, which restarts Vite, and the Cloudflare plugin can
# crash on that restart.
touch .env.local
grep -vE '^(CONVEX_DEPLOYMENT|VITE_CONVEX_URL|VITE_CONVEX_SITE_URL)=' .env.local > .env.tmp.local || true
printf 'CONVEX_DEPLOYMENT=anonymous:anonymous-agent\nVITE_CONVEX_URL=http://127.0.0.1:%s\nVITE_CONVEX_SITE_URL=http://127.0.0.1:%s\n' \
	"$cloud" "$site" >> .env.tmp.local
if cmp -s .env.tmp.local .env.local; then rm .env.tmp.local; else mv .env.tmp.local .env.local; fi

# This checkout's backends, found by the data folder in their command line.
backend_pids() { pgrep -f "convex-local-backend .*--local-storage $root/\.convex/local/default/" || true; }

# A backend whose parent is gone (pid 1) was left behind by a run that crashed:
# stop it. One with a live parent is another `pnpm dev` of this checkout.
for pid in $(backend_pids); do
	if [ "$(ps -o ppid= -p "$pid" | tr -d ' ')" != 1 ]; then
		echo "dev: this checkout is already running (Convex backend pid $pid). Stop that pnpm dev first." >&2
		exit 1
	fi
	kill "$pid"
	echo "dev: stopped a Convex backend left over from an earlier run (pid $pid)"
done
i=0
while [ -n "$(backend_pids)" ] && [ "$i" -lt 20 ]; do i=$((i + 1)); sleep 0.5; done

export CONVEX_AGENT_MODE=anonymous
npx convex dev --local-cloud-port "$cloud" --local-site-port "$site" &
convex_pid=$!
# Stop the backend too: if `convex dev` dies first, its backend outlives it.
trap 'kill "$convex_pid" 2>/dev/null; for pid in $(backend_pids); do kill "$pid" 2>/dev/null; done' EXIT
trap 'exit 130' INT TERM

# Settings first, then the app.
sh scripts/dev-seed.sh "$cloud" "$url"

portless "$name" --force vite dev
