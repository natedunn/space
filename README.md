# Monoceros

> Under development: this project is actively being built and the setup,
> features, and documentation may change frequently.

Welcome to your new TanStack Start app!

# Getting Started

To run this application:

```bash
pnpm install
pnpm run dev
```

`pnpm run dev` now starts the web app through Portless while keeping Convex dev running, so it does not depend on `localhost:3000`.

If you want the old localhost-based workflow instead:

```bash
pnpm run dev:localhost
```

That starts the app at `https://nate-space.localhost` by default. Portless also supports custom local TLDs, for example:

```bash
PORTLESS_TLD=test pnpm run dev
```

# Authentication

The CMS uses [Convex Auth](https://github.com/get-convex/convex-auth) v2 (`2.0.0`, pinned and patched) with GitHub as the only sign-in method, and only the owner can sign in: `convex/lib/owner.ts` rejects any GitHub account without the owner's verified email. Every Convex function that writes data, or reads unpublished documents, checks for the owner on the server.

## Gateway

A GitHub OAuth app has one callback URL, so each tier gets one OAuth app and one gateway Worker (`workers/gateway`) that forwards GitHub's callback to whichever Convex deployment started the sign-in. The deployment signs its address into OAuth `state`; the gateway checks that signature and `ALLOWED_TARGETS`, then redirects. It holds no GitHub credentials.

| Tier | Serves | Gateway | OAuth app callback URL |
|---|---|---|---|
| Dev | every dev deployment and worktree | `nate-space-gateway-dev.hello-fc8.workers.dev` | `https://nate-space-gateway-dev.hello-fc8.workers.dev/oauth/github/callback` |
| Prod | `dapper-squirrel-564` | `nate-space-gateway.hello-fc8.workers.dev` | `https://nate-space-gateway.hello-fc8.workers.dev/oauth/github/callback` |

The patch, `convex/authGateway.ts` and the Worker can go once Convex Auth supports a configurable callback. When upgrading the package, check the patch still applies (`pnpm install` fails if it doesn't).

## Deployment settings

Set these on each Convex deployment:

| Variable | Value |
|---|---|
| `AUTH_GITHUB_CLIENT_ID`, `AUTH_GITHUB_CLIENT_SECRET` | The tier's OAuth app |
| `AUTH_GITHUB_CALLBACK_URL` | The tier's callback URL above |
| `AUTH_GATEWAY_SECRET` | The tier's routing secret, the same value as the gateway's `ROUTING_SECRET` |
| `SITE_URL` | Origins sign-in may return to, comma-separated and exact, such as `https://nate-space.localhost:1355,http://localhost:3000` |

A linked worktree gets its own Portless subdomain, so add that origin to `SITE_URL` or use `pnpm run dev:localhost` there.

To deploy a gateway, from `workers/gateway`:

```bash
pnpm install
pnpm test && pnpm check
pnpm wrangler secret put ROUTING_SECRET -c wrangler.jsonc --env dev
pnpm deploy:dev
```

Use `--env prod` and `pnpm deploy:prod` for the prod tier. Generate each tier's secret once with `openssl rand -base64 32`.

# Building For Production

To build this application for production:

```bash
pnpm run build
```

## Hosting

`www.nate.space` is a Cloudflare Worker (`wrangler.jsonc`) in the "Nate" account. The `nate.space` zone is on Cloudflare, and a redirect rule sends the apex to `www`.

A push to `main` runs Workers Builds, which calls `scripts/cloudflare-deploy.sh` (`pnpm release`):

1. `npx convex deploy` pushes the backend to prod Convex (`dapper-squirrel-564`) and builds the frontend against it.
2. `wrangler deploy` uploads the Worker.

Build variables:

- `CONVEX_DEPLOY_KEY` (secret) is a prod deploy key limited to `deployment:deploy`.
- `PNPM_VERSION` is set to `10.28.2` to match the lockfile.

Convex refuses that key outside `main`, so other branches don't deploy.

## Testing

This project uses [Vitest](https://vitest.dev/) for testing. You can run the tests with:

```bash
pnpm run test
```

## Styling

This project uses [Tailwind CSS](https://tailwindcss.com/) for styling.

### Removing Tailwind CSS

If you prefer not to use Tailwind CSS:

1. Remove the demo pages in `src/routes/demo/`
2. Replace the Tailwind import in `src/styles.css` with your own styles
3. Remove `tailwindcss()` from the plugins array in `vite.config.ts`
4. Uninstall the packages: `pnpm remove @tailwindcss/vite tailwindcss`



## Routing

This project uses [TanStack Router](https://tanstack.com/router) with file-based routing. Routes are managed as files in `src/routes`.

### Adding A Route

To add a new route to your application just add a new file in the `./src/routes` directory.

TanStack will automatically generate the content of the route file for you.

Now that you have two routes you can use a `Link` component to navigate between them.

### Adding Links

To use SPA (Single Page Application) navigation you will need to import the `Link` component from `@tanstack/react-router`.

```tsx
import { Link } from "@tanstack/react-router";
```

Then anywhere in your JSX you can use it like so:

```tsx
<Link to="/about">About</Link>
```

This will create a link that will navigate to the `/about` route.

More information on the `Link` component can be found in the [Link documentation](https://tanstack.com/router/v1/docs/framework/react/api/router/linkComponent).

### Using A Layout

In the File Based Routing setup the layout is located in `src/routes/__root.tsx`. Anything you add to the root route will appear in all the routes. The route content will appear in the JSX where you render `{children}` in the `shellComponent`.

Here is an example layout that includes a header:

```tsx
import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'My App' },
    ],
  }),
  shellComponent: ({ children }) => (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <header>
          <nav>
            <Link to="/">Home</Link>
            <Link to="/about">About</Link>
          </nav>
        </header>
        {children}
        <Scripts />
      </body>
    </html>
  ),
})
```

More information on layouts can be found in the [Layouts documentation](https://tanstack.com/router/latest/docs/framework/react/guide/routing-concepts#layouts).

## Server Functions

TanStack Start provides server functions that allow you to write server-side code that seamlessly integrates with your client components.

```tsx
import { createServerFn } from '@tanstack/react-start'

const getServerTime = createServerFn({
  method: 'GET',
}).handler(async () => {
  return new Date().toISOString()
})

// Use in a component
function MyComponent() {
  const [time, setTime] = useState('')
  
  useEffect(() => {
    getServerTime().then(setTime)
  }, [])
  
  return <div>Server time: {time}</div>
}
```

## API Routes

You can create API routes by using the `server` property in your route definitions:

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

export const Route = createFileRoute('/api/hello')({
  server: {
    handlers: {
      GET: () => json({ message: 'Hello, World!' }),
    },
  },
})
```

## Data Fetching

There are multiple ways to fetch data in your application. You can use TanStack Query to fetch data from a server. But you can also use the `loader` functionality built into TanStack Router to load the data for a route before it's rendered.

For example:

```tsx
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/people')({
  loader: async () => {
    const response = await fetch('https://swapi.dev/api/people')
    return response.json()
  },
  component: PeopleComponent,
})

function PeopleComponent() {
  const data = Route.useLoaderData()
  return (
    <ul>
      {data.results.map((person) => (
        <li key={person.name}>{person.name}</li>
      ))}
    </ul>
  )
}
```

Loaders simplify your data fetching logic dramatically. Check out more information in the [Loader documentation](https://tanstack.com/router/latest/docs/framework/react/guide/data-loading#loader-parameters).

# Demo files

Files prefixed with `demo` can be safely deleted. They are there to provide a starting point for you to play around with the features you've installed.

# Learn More

You can learn more about all of the offerings from TanStack in the [TanStack documentation](https://tanstack.com).

For TanStack Start specific documentation, visit [TanStack Start](https://tanstack.com/start).
