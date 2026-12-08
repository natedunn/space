#!/usr/bin/env sh
# Workers Builds deploy command (main): prod Convex (dapper-squirrel-564), then
# the Worker on www.nate.space. Previews: scripts/preview-build.sh. See
# docs/deploy.md.
set -eu

PRODUCTION=dapper-squirrel-564

branch="${WORKERS_CI_BRANCH:-$(git rev-parse --abbrev-ref HEAD)}"
[ "$branch" = main ] || { echo "cloudflare-deploy: only main deploys to production (this is $branch)" >&2; exit 1; }

: "${CONVEX_DEPLOY_KEY:?CONVEX_DEPLOY_KEY (the prod deploy key) is not set}"
# Keys look like prod:<deployment>|<secret>.
deployment="$(printf '%s' "$CONVEX_DEPLOY_KEY" | sed -n 's/^prod:\([^|]*\)|.*/\1/p')"
[ "$deployment" = "$PRODUCTION" ] || { echo "cloudflare-deploy: CONVEX_DEPLOY_KEY is not $PRODUCTION's prod key; refusing to deploy" >&2; exit 1; }

npx convex deploy --cmd "pnpm run build" --cmd-url-env-var-name VITE_CONVEX_URL
npx wrangler deploy
