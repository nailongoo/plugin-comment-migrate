import { describe, expect, it } from 'vitest'
import { extractWalineComments, parseWalineComments } from '../parse-waline-comments'
import type { Comment } from '../types'

const base: Comment = {
  objectId: 'root-id',
  nick: 'Visitor',
  mail: 'visitor@example.com',
  link: '',
  ua: 'UA',
  ip: '127.0.0.1',
  url: '/archives/hello',
  comment: 'hello',
  status: 'approved',
  createdAt: '2024-01-01T08:00:00.000Z',
  updatedAt: '2024-01-01T08:00:00.000Z',
}

describe('parseWalineComments', () => {
  it('accepts the { data: { Comment } } export shape', () => {
    const comments = extractWalineComments({ data: { Comment: [base] } })
    const [comment] = parseWalineComments(comments)
    expect(comment.kind).toBe('Comment')
    expect(comment.metadata.name).toBe('root-id')
  })

  it('accepts a bare array and numeric ids', () => {
    const [comment, reply] = parseWalineComments(
      extractWalineComments([
        { ...base, objectId: 1 },
        { ...base, objectId: 2, pid: 1, rid: 1, status: 'waiting', comment: 'reply' },
      ]),
    )
    expect(comment.metadata.name).toBe('1')
    expect(reply.kind).toBe('Reply')
    expect(reply.spec).toMatchObject({ commentName: '1', approved: false })
  })

  it('rejects payloads without a Comment array', () => {
    expect(() => extractWalineComments({ data: {} })).toThrow(/Comment/)
  })
})
