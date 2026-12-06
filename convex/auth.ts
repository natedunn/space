import { setupConvexAuth } from '@convex-dev/auth/server'
import { setupGithub } from '@convex-dev/auth/methods/github/server'
import { components, internal } from './_generated/api'
import { viaGateway } from './authGateway'

const auth = setupConvexAuth({ component: components.auth })

export const { signOut, refreshSession, isAuthenticated } = auth

// Exact origins sign-in may return to (comma-separated SITE_URL), set per
// deployment.
const allowedRedirectOrigins = (process.env.SITE_URL ?? 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

const github = setupGithub(auth, {
  component: components.authGithub,
  allowedRedirectOrigins,
}).attachUserCallbacks({
  createUser: internal.users.createUser,
  onSignIn: internal.users.onSignIn,
})

// Routes GitHub's callback through the gateway when AUTH_GATEWAY_SECRET is set.
export const startSignInWithGithub = viaGateway('github', github.startSignInWithGithub)
export const { completeSignInWithGithub } = github
