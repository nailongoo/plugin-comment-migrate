import type { MigrateComment, MigrateReply } from '@/types'
import type { Comment as WalineComment } from './types'

type RefType = 'Post' | 'SinglePage' | 'Plugin' | 'Moment'

function normalizeId(value: string | number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value).trim()
}

function getRefType(url: string): RefType {
  return url.includes('archives')
    ? 'Post'
    : url === '/links'
      ? 'Plugin'
      : url.includes('moments')
        ? 'Moment'
        : 'SinglePage'
}

function extractMomentId(url: string): string {
  const lastSlashIndex = url.lastIndexOf('/')
  return lastSlashIndex === -1 ? '/' : url.slice(lastSlashIndex + 1)
}

function toIsoTime(item: WalineComment): string {
  const value = item.createdAt ?? item.insertedAt
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw new Error(
      `Waline comment ${normalizeId(item.objectId)} has an unparseable createdAt: ${value}`,
    )
  }
  return date.toISOString()
}

function isApproved(item: WalineComment): boolean {
  // Waline status: approved / waiting / spam. Older exports may omit it.
  return !item.status || item.status === 'approved'
}

function createComment(comment: WalineComment, refType: RefType): MigrateComment {
  const url = comment.url ?? '/'
  const createdAt = toIsoTime(comment)
  return {
    refType,
    kind: 'Comment',
    apiVersion: 'content.halo.run/v1alpha1',
    spec: {
      raw: comment.comment,
      content: comment.comment,
      owner: {
        kind: 'Email',
        name: comment.mail,
        displayName: comment.nick,
        annotations: { website: comment.link ?? '' },
      },
      userAgent: comment.ua,
      ipAddress: comment.ip,
      priority: 0,
      top: false,
      allowNotification: true,
      approved: isApproved(comment),
      approvedTime: createdAt,
      creationTime: createdAt,
      hidden: comment.status === 'spam',
      subjectRef: {
        kind: refType,
        group:
          refType === 'Plugin'
            ? 'plugin.halo.run'
            : refType === 'Moment'
              ? 'moment.halo.run'
              : 'content.halo.run',
        version: 'v1alpha1',
        name:
          refType === 'Plugin' ? 'PluginLinks' : refType === 'Moment' ? extractMomentId(url) : url,
      },
      lastReadTime: undefined,
    },
    metadata: { name: normalizeId(comment.objectId) },
  }
}

function createReply(reply: WalineComment, refType: RefType): MigrateReply {
  const createdAt = toIsoTime(reply)
  const rid = normalizeId(reply.rid)
  const pid = normalizeId(reply.pid)
  if (!rid) {
    throw new Error(`Waline reply ${normalizeId(reply.objectId)} is missing its rid`)
  }
  const migrateReply: MigrateReply = {
    refType,
    kind: 'Reply',
    apiVersion: 'content.halo.run/v1alpha1',
    metadata: { name: normalizeId(reply.objectId) },
    spec: {
      raw: reply.comment,
      content: reply.comment,
      owner: {
        kind: 'Email',
        name: reply.mail,
        displayName: reply.nick,
        annotations: { website: reply.link ?? '' },
      },
      userAgent: reply.ua,
      ipAddress: reply.ip,
      priority: 0,
      top: false,
      allowNotification: true,
      approved: isApproved(reply),
      approvedTime: createdAt,
      creationTime: createdAt,
      hidden: reply.status === 'spam',
      commentName: rid,
    },
    status: {},
  }
  if (pid && pid !== rid) {
    migrateReply.spec.quoteReply = pid
  }
  return migrateReply
}

/**
 * Accept the shapes Waline exports come in:
 * - { data: { Comment: [...] } } (LeanCloud / waline export)
 * - { Comment: [...] }
 * - [...] (bare comment array)
 */
export function extractWalineComments(payload: unknown): WalineComment[] {
  if (Array.isArray(payload)) {
    return payload as WalineComment[]
  }
  const root = payload as { data?: { Comment?: unknown }; Comment?: unknown }
  const comments = root?.data?.Comment ?? root?.Comment
  if (!Array.isArray(comments)) {
    throw new Error('Waline 数据格式不正确：未找到 Comment 数组')
  }
  return comments as WalineComment[]
}

export function parseWalineComments(items: WalineComment[]): (MigrateComment | MigrateReply)[] {
  return items.map((item) => {
    if (!normalizeId(item.objectId)) {
      throw new Error('Waline comment is missing objectId')
    }
    const refType = getRefType(item.url ?? '/')
    return normalizeId(item.pid) ? createReply(item, refType) : createComment(item, refType)
  })
}
