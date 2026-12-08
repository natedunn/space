#!/usr/bin/env sh
# Run by scripts/dev.sh once the local backend is up. A new backend gets the
# dev sign-in settings (dev GitHub OAuth app, dev gateway secret and callback)
# copied from cloud dev, clever-avocet-368; every run sets SITE_URL to this
# checkout's URL, the one origin sign-in may return to. Until the settings are
# in, Convex holds the first push and retries it by itself.
#   usage: dev-seed.sh <cloud port> <app url>
set -eu
cloud="$1"
url="$2"

i=0
until curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$cloud/version"; do
	i=$((i + 1))
	[ "$i" -lt 60 ] || { echo "dev-seed: backend on :$cloud never came up" >&2; exit 1; }
	sleep 1
done

if ! npx convex env list 2>/dev/null | grep -q '^AUTH_GITHUB_CLIENT_ID'; then
	umask 077
	file="$(mktemp)"
	trap 'rm -f "$file"' EXIT
	npx convex env list --include-values --deployment clever-avocet-368 | grep -vE '^SITE_URL=' > "$file"
	npx convex env set --from-file "$file" > /dev/null
	echo "dev-seed: copied dev settings from clever-avocet-368"
fi

if [ "$(npx convex env get SITE_URL 2>/dev/null)" != "$url" ]; then
	npx convex env set SITE_URL "$url" > /dev/null
	echo "dev-seed: SITE_URL=$url"
fi
