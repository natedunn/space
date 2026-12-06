import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { isOwner, requireOwner } from './lib/owner'

const kindValidator = v.union(
  v.literal('page'),
  v.literal('writing'),
  v.literal('project'),
  v.literal('note'),
)

const statusValidator = v.union(
  v.literal('draft'),
  v.literal('published'),
  v.literal('archived'),
)

export const listDocuments = query({
  args: {
    kind: v.optional(kindValidator),
    status: v.optional(statusValidator),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.min(args.limit ?? 50, 100)

    // Only the owner sees drafts and archived documents.
    const owner = await isOwner(ctx)
    if (!owner && args.status && args.status !== 'published') {
      return []
    }
    const status = owner ? args.status : 'published'

    if (args.kind && status) {
      return await ctx.db
        .query('documents')
        .withIndex('by_kind_status', (q) =>
          q.eq('kind', args.kind!).eq('status', status),
        )
        .order('desc')
        .take(limit)
    }

    if (args.kind) {
      return await ctx.db
        .query('documents')
        .withIndex('by_kind', (q) => q.eq('kind', args.kind!))
        .order('desc')
        .take(limit)
    }

    if (status) {
      return await ctx.db
        .query('documents')
        .withIndex('by_status', (q) => q.eq('status', status))
        .order('desc')
        .take(limit)
    }

    return await ctx.db.query('documents').withIndex('by_updatedAt').order('desc').take(limit)
  },
})

export const getDocumentBySlug = query({
  args: {
    slug: v.string(),
  },
  handler: async (ctx, args) => {
    const document = await ctx.db
      .query('documents')
      .withIndex('by_slug', (q) => q.eq('slug', args.slug))
      .unique()

    if (document?.status !== 'published' && !(await isOwner(ctx))) {
      return null
    }

    return document
  },
})

export const upsertDocument = mutation({
  args: {
    slug: v.string(),
    kind: kindValidator,
    status: statusValidator,
    title: v.string(),
    summary: v.optional(v.string()),
    body: v.string(),
    tags: v.array(v.string()),
    featured: v.boolean(),
    publishedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx)

    const now = Date.now()
    const existing = await ctx.db
      .query('documents')
      .withIndex('by_slug', (q) => q.eq('slug', args.slug))
      .unique()

    if (existing) {
      await ctx.db.patch(existing._id, {
        ...args,
        updatedAt: now,
      })
      return existing._id
    }

    return await ctx.db.insert('documents', {
      ...args,
      updatedAt: now,
      createdAt: now,
    })
  },
})

export const removeDocument = mutation({
  args: {
    slug: v.string(),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx)

    const existing = await ctx.db
      .query('documents')
      .withIndex('by_slug', (q) => q.eq('slug', args.slug))
      .unique()

    if (!existing) {
      return { ok: false }
    }

    await ctx.db.delete(existing._id)
    return { ok: true }
  },
})
