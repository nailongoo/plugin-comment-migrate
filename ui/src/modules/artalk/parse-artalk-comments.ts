import type { MigrateComment, MigrateReply } from '@/types'
import type { Data } from './types'

type RefType = 'Post' | 'SinglePage' | 'Plugin'

function normalizeId(value: string | number | null | undefined): string {
  return value === null || value === undefined ? '0' : String(value).trim() || '0'
}

function getRefType(pageKey: string): RefType {
  return pageKey.includes('archives') ? 'Post' : pageKey === '/links' ? 'Plugin' : 'SinglePage'
}

function toIsoTime(value: string): string {
  // Artalk exports "2024-01-02 03:04:05 +0800 CST" style timestamps in
  // .artrans files and ISO strings in newer JSON exports. Keep the wall
  // clock time as-is for the former (matching the original parser) and
  // parse the latter properly.
  const isoLike = value.includes('T')
  const date = isoLike ? new Date(value) : new Date(value.substring(0, 19).replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Artalk comment has an unparseable created_at: ${value}`)
  }
  return date.toISOString()
}

/**
 * Walk up the rid chain to the top-level comment id. Returns null when
 * the chain is broken (parent missing from the export) or cyclic, so the
 * caller can skip the record instead of looping forever.
 */
export function findTopLevelId(items: Data[], idToFind: string): string | null {
  const parentMap = new Map<string, string>()
  for (const item of items) {
    parentMap.set(normalizeId(item.id), normalizeId(item.rid))
  }
  let currentId = idToFind
  const seen = new Set<string>()
  for (;;) {
    const parentId = parentMap.get(currentId)
    if (parentId === undefined) {
      return null
    }
    if (parentId === '0') {
      return currentId
    }
    if (seen.has(currentId)) {
      return null
    }
    seen.add(currentId)
    currentId = parentId
  }
}

function createComment(comment: Data, refType: RefType): MigrateComment {
  const createdAt = toIsoTime(comment.created_at)
  return {
    refType,
    kind: 'Comment',
    apiVersion: 'content.halo.run/v1alpha1',
    spec: {
      raw: comment.content,
      content: comment.content,
      owner: {
        kind: 'Email',
        name: comment.email,
        displayName: comment.nick,
        annotations: { website: comment.link ?? '' },
      },
      userAgent: comment.ua,
      ipAddress: comment.ip,
      priority: 0,
      top: String(comment.is_pinned) === '1' || String(comment.is_pinned) === 'true',
      allowNotification: true,
      approved: !(String(comment.is_pending) === '1' || String(comment.is_pending) === 'true'),
      approvedTime: createdAt,
      creationTime: createdAt,
      hidden: String(comment.is_collapsed) === '1' || String(comment.is_collapsed) === 'true',
      subjectRef: {
        kind: refType,
        group: refType === 'Plugin' ? 'plugin.halo.run' : 'content.halo.run',
        version: 'v1alpha1',
        name: refType === 'Plugin' ? 'PluginLinks' : comment.page_key,
      },
      lastReadTime: undefined,
    },
    metadata: { name: normalizeId(comment.id) },
  }
}

function createReply(
  reply: Data,
  refType: RefType,
  commentName: string,
  quoteReply: string,
): MigrateReply {
  const createdAt = toIsoTime(reply.created_at)
  const migrateReply: MigrateReply = {
    refType,
    kind: 'Reply',
    apiVersion: 'content.halo.run/v1alpha1',
    metadata: { name: normalizeId(reply.id) },
    spec: {
      raw: reply.content,
      content: reply.content,
      owner: {
        kind: 'Email',
        name: reply.email,
        displayName: reply.nick,
        annotations: { website: reply.link ?? '' },
      },
      userAgent: reply.ua,
      ipAddress: reply.ip,
      priority: 0,
      top: false,
      allowNotification: true,
      approved: !(String(reply.is_pending) === '1' || String(reply.is_pending) === 'true'),
      approvedTime: createdAt,
      creationTime: createdAt,
      hidden: String(reply.is_collapsed) === '1' || String(reply.is_collapsed) === 'true',
      commentName,
    },
    status: {},
  }
  if (quoteReply && quoteReply !== commentName) {
    migrateReply.spec.quoteReply = quoteReply
  }
  return migrateReply
}

export function parseArtalkComments(items: Data[]): (MigrateComment | MigrateReply)[] {
  if (!Array.isArray(items)) {
    throw new Error('Artalk 数据格式不正确：期望评论数组')
  }
  const comments: (MigrateComment | MigrateReply)[] = []
  for (const item of items) {
    if (!item.page_key) {
      throw new Error(`Artalk comment ${normalizeId(item.id)} is missing page_key`)
    }
    const refType = getRefType(item.page_key)
    const rid = normalizeId(item.rid)
    if (rid === '0') {
      comments.push(createComment(item, refType))
    } else {
      const commentName = findTopLevelId(items, normalizeId(item.id))
      if (!commentName) {
        throw new Error(
          `Artalk reply ${normalizeId(item.id)} has a broken parent chain (rid=${rid})`,
        )
      }
      comments.push(createReply(item, refType, commentName, rid))
    }
  }
  return comments
}
