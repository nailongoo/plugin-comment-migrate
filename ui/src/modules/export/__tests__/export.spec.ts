import { describe, expect, it } from 'vitest'
import { parseArtalkComments } from '../../artalk/parse-artalk-comments'
import { parseTwikooComments } from '../../twikoo/parse-twikoo-comments'
import { extractWalineComments, parseWalineComments } from '../../waline/parse-waline-comments'
import { buildExportFile } from '../build-export-file'
import { convertToArtalk } from '../convert-artalk'
import { convertToTwikoo } from '../convert-twikoo'
import { convertToWaline } from '../convert-waline'
import { normalizeHaloComments } from '../normalize'
import { defaultExportOptions, type HaloExportData } from '../types'

function fixture(): HaloExportData {
  return {
    posts: [
      {
        apiVersion: 'content.halo.run/v1alpha1',
        kind: 'Post',
        metadata: { name: 'post-1' },
        spec: { title: 'Hello World', slug: 'hello' } as never,
        status: { permalink: 'https://example.com/archives/hello' },
      },
    ],
    singlePages: [
      {
        apiVersion: 'content.halo.run/v1alpha1',
        kind: 'SinglePage',
        metadata: { name: 'page-1' },
        spec: { title: 'About', slug: 'about' } as never,
        status: { permalink: '/about' },
      },
    ],
    users: [
      {
        apiVersion: 'v1alpha1',
        kind: 'User',
        metadata: { name: 'admin' },
        spec: { displayName: '博主', email: 'admin@example.com' } as never,
      },
    ],
    comments: [
      {
        apiVersion: 'content.halo.run/v1alpha1',
        kind: 'Comment',
        metadata: { name: 'comment-1', creationTimestamp: '2024-01-01T08:00:00Z' },
        spec: {
          raw: '**nice** post',
          content: '<p><strong>nice</strong> post</p>',
          owner: {
            kind: 'Email',
            name: 'visitor@example.com',
            displayName: 'Visitor',
            annotations: { website: 'https://visitor.example' },
          },
          userAgent: 'Test UA',
          ipAddress: '203.0.113.1',
          priority: 0,
          top: true,
          allowNotification: true,
          approved: true,
          creationTime: '2024-01-01T08:00:00Z',
          hidden: false,
          subjectRef: {
            kind: 'Post',
            group: 'content.halo.run',
            version: 'v1alpha1',
            name: 'post-1',
          },
        },
      },
      {
        apiVersion: 'content.halo.run/v1alpha1',
        kind: 'Comment',
        metadata: { name: 'comment-pending', creationTimestamp: '2024-01-03T08:00:00Z' },
        spec: {
          raw: 'waiting',
          content: '<p>waiting</p>',
          owner: { kind: 'Email', name: 'pending@example.com', displayName: 'Pending' },
          priority: 0,
          top: false,
          allowNotification: true,
          approved: false,
          creationTime: '2024-01-03T08:00:00Z',
          hidden: false,
          subjectRef: {
            kind: 'SinglePage',
            group: 'content.halo.run',
            version: 'v1alpha1',
            name: 'page-1',
          },
        },
      },
      {
        apiVersion: 'content.halo.run/v1alpha1',
        kind: 'Comment',
        metadata: { name: 'comment-hidden', creationTimestamp: '2024-01-04T08:00:00Z' },
        spec: {
          raw: 'hidden',
          content: '<p>hidden</p>',
          owner: { kind: 'Email', name: 'hidden@example.com', displayName: 'Hidden' },
          priority: 0,
          top: false,
          allowNotification: true,
          approved: true,
          creationTime: '2024-01-04T08:00:00Z',
          hidden: true,
          subjectRef: {
            kind: 'Post',
            group: 'content.halo.run',
            version: 'v1alpha1',
            name: 'post-1',
          },
        },
      },
    ],
    replies: [
      {
        apiVersion: 'content.halo.run/v1alpha1',
        kind: 'Reply',
        metadata: { name: 'reply-1', creationTimestamp: '2024-01-01T09:00:00Z' },
        spec: {
          raw: 'thanks!',
          content: '<p>thanks!</p>',
          owner: { kind: 'User', name: 'admin', displayName: '博主' },
          priority: 0,
          top: false,
          allowNotification: true,
          approved: true,
          creationTime: '2024-01-01T09:00:00Z',
          hidden: false,
          commentName: 'comment-1',
        },
        status: {},
      },
      {
        apiVersion: 'content.halo.run/v1alpha1',
        kind: 'Reply',
        metadata: { name: 'reply-2', creationTimestamp: '2024-01-01T10:00:00Z' },
        spec: {
          raw: 'nested reply',
          content: '<p>nested reply</p>',
          owner: { kind: 'Email', name: 'visitor@example.com', displayName: 'Visitor' },
          priority: 0,
          top: false,
          allowNotification: true,
          approved: true,
          creationTime: '2024-01-01T10:00:00Z',
          hidden: false,
          commentName: 'comment-1',
          quoteReply: 'reply-1',
        },
        status: {},
      },
      {
        apiVersion: 'content.halo.run/v1alpha1',
        kind: 'Reply',
        metadata: { name: 'reply-orphan', creationTimestamp: '2024-01-02T08:00:00Z' },
        spec: {
          raw: 'orphan',
          content: '<p>orphan</p>',
          owner: { kind: 'Email', name: 'orphan@example.com', displayName: 'Orphan' },
          priority: 0,
          top: false,
          allowNotification: true,
          approved: true,
          creationTime: '2024-01-02T08:00:00Z',
          hidden: false,
          commentName: 'missing-comment',
        },
        status: {},
      },
    ],
  }
}

const options = {
  ...defaultExportOptions,
  siteName: 'Test Blog',
  siteUrl: 'https://example.com',
  adminEmail: 'admin@example.com',
}

describe('normalizeHaloComments', () => {
  it('resolves page URLs, user emails and reply hierarchy', () => {
    const { records, report } = normalizeHaloComments(fixture(), options)
    expect(report.exported).toBe(4)
    expect(report.skippedHidden).toBe(1)
    expect(report.skippedOrphanReplies).toBe(1)

    const root = records.find((r) => r.haloName === 'comment-1')
    expect(root?.pageUrl).toBe('/archives/hello')
    expect(root?.pageTitle).toBe('Hello World')
    expect(root?.top).toBe(true)

    const reply = records.find((r) => r.haloName === 'reply-1')
    expect(reply?.email).toBe('admin@example.com')
    expect(reply?.parentHaloName).toBe('comment-1')

    const nested = records.find((r) => r.haloName === 'reply-2')
    expect(nested?.rootHaloName).toBe('comment-1')
    expect(nested?.parentHaloName).toBe('reply-1')
  })

  it('honours includePending / includeHidden / stripIpAndUa / url rewrite', () => {
    const { records, report } = normalizeHaloComments(fixture(), {
      ...options,
      includePending: false,
      includeHidden: true,
      stripIpAndUa: true,
      urlReplaceFrom: '/archives/',
      urlReplaceTo: '/posts/',
    })
    expect(report.skippedPending).toBe(1)
    expect(records.some((r) => r.haloName === 'comment-hidden')).toBe(true)
    expect(records[0].pageUrl).toBe('/posts/hello')
    expect(records[0].ip).toBe('')
    expect(records[0].ua).toBe('')
  })
})

describe('converters', () => {
  const { records } = normalizeHaloComments(fixture(), options)

  it('exports Artalk as all-string records with pending/pinned flags', () => {
    const artalk = convertToArtalk(records, options)
    expect(artalk).toHaveLength(4)
    for (const record of artalk) {
      for (const value of Object.values(record)) {
        expect(typeof value).toBe('string')
      }
      expect(record.site_name).not.toBe('')
      expect(record.page_key).not.toBe('')
    }
    const root = artalk[0]
    expect(root.id).toBe('halo-comment-1')
    expect(root.rid).toBe('0')
    expect(root.is_pinned).toBe('true')
    expect(root.page_key).toBe('/archives/hello')
    expect(root.content).toBe('**nice** post')
    expect(root.created_at).toBe('2024-01-01 08:00:00 +0000')
    const nested = artalk.find((r) => r.content === 'nested reply')
    expect(nested?.rid).toBe('halo-reply-1')
    const pending = artalk.find((r) => r.content === 'waiting')
    expect(pending?.is_pending).toBe('true')
    expect(pending?.page_key).toBe('/about')
    const admin = artalk.find((r) => r.content === 'thanks!')
    expect(admin?.badge_name).toBe('博主')
  })

  it('exports Twikoo with HTML body, pid/rid and epoch timestamps', () => {
    const twikoo = convertToTwikoo(records, options)
    const root = twikoo[0]
    expect(root._id).toBe('halo-comment-1')
    expect(root.comment).toContain('<strong>nice</strong>')
    expect(root.created).toBe(Date.parse('2024-01-01T08:00:00Z'))
    const nested = twikoo.find((r) => r._id === 'halo-reply-2')
    expect(nested?.rid).toBe('halo-comment-1')
    expect(nested?.pid).toBe('halo-reply-1')
    expect(nested?.markdown).toBe('nested reply')
    const pending = twikoo.find((r) => r._id === 'halo-comment-pending')
    expect(pending?.isSpam).toBe(true)
  })

  it('exports Waline with envelope and status mapping', () => {
    const waline = convertToWaline(records, options)
    expect(waline.type).toBe('waline')
    expect(waline.tables).toEqual(['Comment'])
    expect(waline.data.Comment).toHaveLength(4)
    const nested = waline.data.Comment.find((r) => r.objectId === 'halo-reply-2')
    expect(nested?.rid).toBe('halo-comment-1')
    expect(nested?.pid).toBe('halo-reply-1')
    expect(nested?.comment).toBe('nested reply')
    const pending = waline.data.Comment.find((r) => r.objectId === 'halo-comment-pending')
    expect(pending?.status).toBe('waiting')
  })
})

describe('round trip through the import parsers', () => {
  const { records } = normalizeHaloComments(fixture(), options)

  it('Artalk export can be re-imported', () => {
    const imported = parseArtalkComments(convertToArtalk(records, options) as never)
    expect(imported).toHaveLength(4)
    const nested = imported.find((r) => r.spec.raw === 'nested reply')
    expect(nested?.kind).toBe('Reply')
    expect(nested?.spec).toMatchObject({
      commentName: 'halo-comment-1',
      quoteReply: 'halo-reply-1',
    })
  })

  it('Twikoo export can be re-imported', () => {
    const imported = parseTwikooComments(convertToTwikoo(records, options) as never)
    expect(imported).toHaveLength(4)
    const nested = imported.find((r) => r.metadata.name === 'halo-reply-2')
    expect(nested?.spec).toMatchObject({
      commentName: 'halo-comment-1',
      quoteReply: 'halo-reply-1',
    })
  })

  it('Waline export can be re-imported', () => {
    const payload = convertToWaline(records, options)
    const imported = parseWalineComments(extractWalineComments(payload))
    expect(imported).toHaveLength(4)
    const pending = imported.find((r) => r.metadata.name === 'halo-comment-pending')
    expect(pending?.spec.approved).toBe(false)
  })
})

describe('buildExportFile', () => {
  it('produces parseable JSON with the right filenames', () => {
    const { records, report } = normalizeHaloComments(fixture(), options)
    for (const format of ['artalk', 'twikoo', 'waline', 'halo-json'] as const) {
      const file = buildExportFile(format, records, options, fixture(), report)
      expect(() => JSON.parse(file.content)).not.toThrow()
      expect(file.filename).toContain(format === 'halo-json' ? 'backup' : format)
    }
    expect(buildExportFile('artalk', records, options).filename).toMatch(/\.artrans$/)
  })
})
