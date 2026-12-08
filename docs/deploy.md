# Deploying

Cloudflare Workers Builds builds every push to `natedunn/space`:

| Branch | Convex | Worker | URL |
|---|---|---|---|
| `main` | prod, `dapper-squirrel-564` | `wrangler deploy` | `https://www.nate.space` |
| anything else | a preview named after the branch | `wrangler preview --name <branch>` | `https://<branch>.preview.nate.space` |

The branch becomes one DNS label (`scripts/preview-name.sh`): lowercased,
anything outside `[a-z0-9-]` turned into `-`, at most 40 characters. So
`t3/simplify-homepage` previews at `t3-simplify-homepage.preview.nate.space`.

- **Convex URLs are baked in at build.** `convex deploy --cmd` sets
  `VITE_CONVEX_URL` for the build, so the Worker has no runtime vars or
  secrets, in production or in previews.
- **Previews sign in through the dev tier.** A preview's Convex deployment is
  `https://<something>.convex.site`, which the dev gateway's `ALLOWED_TARGETS`
  already allows, and it uses the dev GitHub OAuth app.
- **Convex previews start from defaults.** Every new preview copies the
  project's preview defaults (`npx convex env default list --type preview`):
  the dev GitHub OAuth app, the dev gateway secret and callback. Only
  `SITE_URL` differs per branch, and `scripts/preview-build.sh` sets it.
- **Cleanup is automatic.** Convex deletes previews after a while without a
  deploy, and Cloudflare deletes the oldest Worker Previews past its limit.
  To remove one now: `npx wrangler preview delete --name <name>` and delete the
  preview in the Convex dashboard.

## Scripts

- `scripts/cloudflare-deploy.sh` (`pnpm release`): refuses anything but `main`
  with `dapper-squirrel-564`'s prod key, then `convex deploy` and
  `wrangler deploy`.
- `scripts/preview-build.sh` then `wrangler preview` (`pnpm release:preview`):
  refuses anything but a preview deploy key, deploys the Convex preview, sets
  its `SITE_URL`, and builds against it.

## Workers Builds settings

Workers & Pages → `nate-space` → Settings → Builds:

- Git repository: `natedunn/space`, production branch `main`.
- Deploy command (production): `sh scripts/cloudflare-deploy.sh`.
- Preview command (Cloudflare requires it to call `npx wrangler preview`
  itself):
  `sh scripts/preview-build.sh && npx wrangler preview --name "$(sh scripts/preview-name.sh)"`
- Enable preview builds: **on**, using Worker Previews.
- Build secret `CONVEX_DEPLOY_KEY`, set separately on each tab so preview
  builds never see the prod key:
  - Production: the prod deploy key (`dapper-squirrel-564` → Settings → Deploy
    keys), limited to deploying.
  - Previews: a preview deploy key (project Settings → Preview deploy keys).
- Build variable `PNPM_VERSION=10.28.2` on both, to match the lockfile.

## Preview defaults

Set once, from the dev deployment's values (only new previews pick up a
change):

```sh
umask 077; f="$(mktemp)"
npx convex env list --include-values --deployment clever-avocet-368 | grep -v '^SITE_URL=' > "$f"
npx convex env default set --type preview --from-file "$f"
rm "$f"
```

## The preview domain

`preview.nate.space` is a custom domain on the Worker with
`previews_enabled: true, enabled: false` (`wrangler.jsonc`): it serves no
production traffic, and Cloudflare provisions `*.preview.nate.space` DNS and
its certificate. `wrangler deploy` creates it; `wrangler preview` never does,
so it exists once a `main` deploy includes it.
