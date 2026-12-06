import { vGithubProfile } from '@convex-dev/auth/methods/github/server'
import { v } from 'convex/values'
import { internalMutation, query } from './_generated/server'
import { assertOwnerProfile, isOwner as callerIsOwner } from './lib/owner'

const githubMethod = v.object({
  name: v.literal('github'),
  profile: vGithubProfile,
})

export const createUser = internalMutation({
  args: { method: githubMethod },
  returns: v.id('users'),
  handler: async (ctx, { method }) => {
    assertOwnerProfile(method.profile)

    return await ctx.db.insert('users', {
      email: method.profile.email!,
      name: method.profile.name,
      avatarUrl: method.profile.avatarUrl,
    })
  },
})

/** Runs on every sign-in, so a change on the GitHub side is picked up here. */
export const onSignIn = internalMutation({
  args: { method: githubMethod, userId: v.id('users') },
  returns: v.null(),
  handler: async (ctx, { method, userId }) => {
    assertOwnerProfile(method.profile)

    await ctx.db.patch('users', userId, {
      email: method.profile.email!,
      name: method.profile.name,
      avatarUrl: method.profile.avatarUrl,
    })
    return null
  },
})

export const isOwner = query({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => await callerIsOwner(ctx),
})
