# Local development

```sh
pnpm dev
```

`scripts/dev.sh` gives each checkout its own local Convex backend and its own
URL through [Portless](https://github.com/vercel-labs/portless), so several
worktrees can run at once without touching each other's data:

| Checkout | URL | Backend ports |
|---|---|---|
| main (`~/Code/nate.space`) | `https://nate-space.localhost:1355` | 3280, 3281 |
| any other worktree | `https://<branch>.nate-space.localhost:1355` (branch without its `t3/` style prefix) | 32000-43999, stable per folder |

What it does, in order:

1. Writes `CONVEX_DEPLOYMENT=anonymous:anonymous-agent`, `VITE_CONVEX_URL` and
   `VITE_CONVEX_SITE_URL` into `.env.local` before anything starts (a later
   rewrite would restart Vite, which can crash the Cloudflare plugin).
2. Stops a backend of this checkout left behind by a crashed run, or refuses
   to start if another `pnpm dev` of this checkout is still running.
3. Starts `convex dev` against a local backend (`CONVEX_AGENT_MODE=anonymous`),
   with its data in `.convex/`.
4. `scripts/dev-seed.sh`: the first time, copies the dev sign-in settings
   (`AUTH_GITHUB_CLIENT_ID`, `AUTH_GITHUB_CLIENT_SECRET`,
   `AUTH_GITHUB_CALLBACK_URL`, `AUTH_GATEWAY_SECRET`) from the cloud dev
   deployment `clever-avocet-368`; every run sets `SITE_URL` to this
   checkout's URL.
5. Starts Vite through Portless under this checkout's name.

## Sign-in

GitHub sign-in works in every checkout with no setup:

- The dev GitHub OAuth app's one callback is the dev gateway
  (`nate-space-gateway-dev.hello-fc8.workers.dev`).
- The backend signs its own address (`http://127.0.0.1:<site port>`) into the
  OAuth `state`. The gateway checks it against `ALLOWED_TARGETS`, which allows
  any loopback port, and sends the browser on to it.
- The backend then returns the browser to `SITE_URL`, which is this
  checkout's URL and nothing else.

Only the owner's GitHub account can sign in (`convex/lib/owner.ts`).

## Notes

- Each checkout's data is its own and starts empty. Delete `.convex/` to reset.
- Changing a dev sign-in setting: change it on `clever-avocet-368`
  (`npx convex env set --deployment clever-avocet-368 …`), then delete
  `.convex/` in each checkout (or set it there too) so the seed copies it again.
- Portless needs its local CA trusted once per machine: `portless trust`.
