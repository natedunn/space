import { defineApp } from 'convex/server'
import { v } from 'convex/values'
import auth from '@convex-dev/auth/convex.config.js'
import authGithub from '@convex-dev/auth/components/github/convex.config.js'

const app = defineApp({
  env: {
    AUTH_GITHUB_CLIENT_ID: v.string(),
    AUTH_GITHUB_CLIENT_SECRET: v.string(),
    // The tier gateway's callback, e.g.
    // https://nate-space-gateway-dev.hello-fc8.workers.dev/oauth/github/callback.
    // Unset = this deployment's own callback. Needs our @convex-dev/auth patch.
    AUTH_GITHUB_CALLBACK_URL: v.optional(v.string()),
  },
})

app.use(auth)

// GitHub redirects to the tier's gateway, which forwards to this deployment's
// /oauth/github/callback.
app.use(authGithub, {
  httpPrefix: '/oauth/github',
  env: {
    CLIENT_ID: app.env.AUTH_GITHUB_CLIENT_ID,
    CLIENT_SECRET: app.env.AUTH_GITHUB_CLIENT_SECRET,
    CALLBACK_URL: app.env.AUTH_GITHUB_CALLBACK_URL,
  },
})

export default app
