import { describe, expect, it } from 'vitest'
import type { QueryCtx } from '../_generated/server'
import { assertOwnerProfile, isOwner, requireOwner } from './owner'

const profile = {
  id: '1',
  login: 'someone',
  email: 'hello@natedunn.net',
  emailVerified: true,
}

function ctxFor(subject: string | null, email?: string) {
  return {
    auth: {
      getUserIdentity: async () => (subject === null ? null : { subject }),
    },
    // getAuthUserId looks the session up; here every session is live.
    runQuery: async () => ({ userId: subject }),
    db: {
      get: async () => (email === undefined ? null : { email }),
    },
  } as unknown as QueryCtx
}

describe('assertOwnerProfile', () => {
  it('accepts the verified owner email, ignoring case', () => {
    expect(() => assertOwnerProfile(profile)).not.toThrow()
    expect(() =>
      assertOwnerProfile({ ...profile, email: 'Hello@NateDunn.net' }),
    ).not.toThrow()
  })

  it('rejects an unverified owner email', () => {
    expect(() =>
      assertOwnerProfile({ ...profile, emailVerified: false }),
    ).toThrow()
  })

  it('rejects any other or missing email', () => {
    expect(() =>
      assertOwnerProfile({ ...profile, email: 'someone@example.com' }),
    ).toThrow()
    expect(() =>
      assertOwnerProfile({ ...profile, email: 'hello@natedunn.net.evil.com' }),
    ).toThrow()
    expect(() =>
      assertOwnerProfile({ ...profile, email: undefined }),
    ).toThrow()
  })
})

describe('isOwner', () => {
  it('is true only for a signed-in user with the owner email', async () => {
    expect(await isOwner(ctxFor('user1', 'hello@natedunn.net'))).toBe(true)
    expect(await isOwner(ctxFor('user1', 'someone@example.com'))).toBe(false)
    expect(await isOwner(ctxFor('user1'))).toBe(false)
    expect(await isOwner(ctxFor(null))).toBe(false)
  })
})

describe('requireOwner', () => {
  it('throws for anonymous callers', async () => {
    await expect(requireOwner(ctxFor(null))).rejects.toThrow('Unauthorized')
  })
})
