import { getAuthUserId } from '@convex-dev/auth/server'
import type { GithubProfile } from '@convex-dev/auth/methods/github/server'
import { ConvexError } from 'convex/values'
import type { MutationCtx, QueryCtx } from '../_generated/server'

/** The only person allowed to sign in. */
const OWNER_EMAIL = 'hello@natedunn.net'

function isOwnerEmail(email: string | undefined) {
  return email?.trim().toLowerCase() === OWNER_EMAIL
}

/**
 * Rejects a sign-in unless GitHub vouches for the owner's email. `emailVerified`
 * matters: an unverified address is just text the account holder typed in.
 */
export function assertOwnerProfile(profile: GithubProfile) {
  if (!profile.emailVerified || !isOwnerEmail(profile.email)) {
    throw new ConvexError({ code: 'NOT_OWNER' })
  }
}

/** Whether the caller is signed in as the owner. */
export async function isOwner(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx)
  if (userId === null) {
    return false
  }

  const user = await ctx.db.get('users', userId)
  return isOwnerEmail(user?.email)
}

export async function requireOwner(ctx: QueryCtx | MutationCtx) {
  if (!(await isOwner(ctx))) {
    throw new Error('Unauthorized')
  }
}
