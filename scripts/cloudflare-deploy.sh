#!/usr/bin/env sh
# Workers Builds deploy command (main): prod Convex (dapper-squirrel-564), then
# the Worker on www.nate.space. Same as sportsball.live.
set -eu

: "${CONVEX_DEPLOY_KEY:?CONVEX_DEPLOY_KEY (the prod deploy key) is not set}"
# --cmd also gets VITE_CONVEX_SITE_URL.
npx convex deploy --cmd "pnpm run build" --cmd-url-env-var-name VITE_CONVEX_URL
npx wrangler deploy
