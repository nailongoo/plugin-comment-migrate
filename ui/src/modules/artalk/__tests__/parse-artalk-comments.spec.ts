import { describe, expect, it } from 'vitest'
import { parseArtalkComments } from '../parse-artalk-comments'
import type { Data } from '../types'

const base: Data = {
  id: '1',
  rid: '0',
  content: 'hello',
  ua: 'UA',
  ip: '127.0.0.1',
  is_collapsed: '0',
  is_pending: '0',
  is_pinned: '0',
  vote_up: '0',
  vote_down: '0',
  created_at: '2024-01-01 08:00:00 +0800 CST',
  updated_at: '2024-01-01 08:00:00 +0800 CST',
  nick: 'Visitor',
  email: 'visitor@example.com',
  link: '',
  badge_name: '',
  badge_color: '',
  page_key: '/archives/hello',
  page_title: 'Hello',
  page_admin_only: '0',
  site_name: 'Blog',
  site_urls: 'https://example.com',
}

describe('parseArtalkComments', () => {
  it('parses string-typed .artrans records', () => {
    const [comment] = parseArtalkComments([base])
    expect(comment.kind).toBe('Comment')
    expect(comment.metadata.name).toBe('1')
    expect(comment.spec).toMatchObject({ approved: true, hidden: false })
  })

  it('parses numeric ids and boolean flags from newer exports', () => {
    const [comment, reply] = parseArtalkComments([
      { ...base, id: 1, rid: 0, is_pinned: true },
      { ...base, id: 2, rid: 1, is_pending: true, content: 'reply' },
    ])
    expect(comment.spec.top).toBe(true)
    expect(reply.kind).toBe('Reply')
    expect(reply.spec).toMatchObject({ commentName: '1', approved: false })
  })

  it('rejects a reply whose parent chain is broken instead of looping', () => {
    expect(() => parseArtalkComments([{ ...base, id: 2, rid: 99 }])).toThrow(/broken parent chain/)
  })
})
