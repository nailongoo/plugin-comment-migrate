import { pickContent } from './normalize'
import type { ExportOptions, NormalizedComment } from './types'

/**
 * Waline export envelope. The admin "数据迁移" import validates
 * `type === "waline"` and replaces the listed tables wholesale, so only
 * the Comment table is included — exporting Users could overwrite the
 * target admin account, and comments must not carry `user_id` without a
 * Users table (it crashes the relationship rebuild in @waline/vercel
 * 1.43.4). Ids are regenerated on import; string ids with a prefix also
 * dodge that version's numeric-id relationship bug. Root comments omit
 * pid/rid entirely ("0"/"" are not root markers in Waline).
 */
export interface WalineExportRecord {
  objectId: string
  comment: string
  url: string
  nick: string
  mail: string
  link: string
  ua: string
  ip: string
  pid?: string
  rid?: string
  status: 'approved' | 'waiting' | 'spam'
  sticky: boolean
  like: number
  insertedAt: string
  createdAt: string
  updatedAt: string
}

export interface WalineExportFile {
  type: 'waline'
  version: 1
  time: number
  tables: ['Comment']
  data: {
    Comment: WalineExportRecord[]
  }
}

export function walineId(haloName: string): string {
  return `halo-${haloName.replace(/[^A-Za-z0-9_-]/g, '-')}`
}

/** SQL-backed Waline stores these in varchar(255) columns. */
function truncate255(value: string): string {
  return value.length > 255 ? value.slice(0, 255) : value
}

export function convertToWaline(
  records: NormalizedComment[],
  options: ExportOptions,
): WalineExportFile {
  const comments = records.map((record) => {
    const createdAt = record.createdAt.toISOString()
    const result: WalineExportRecord = {
      objectId: walineId(record.haloName),
      comment: pickContent(record, 'waline', options),
      url: truncate255(record.pageUrl),
      nick: truncate255(record.nick),
      mail: truncate255(record.email),
      link: truncate255(record.link),
      ua: record.ua,
      ip: record.ip,
      // Only approved/waiting/spam exist; any other value would be
      // treated as publicly visible by Waline.
      status: record.hidden ? 'spam' : record.approved ? 'approved' : 'waiting',
      sticky: record.top,
      like: 0,
      insertedAt: createdAt,
      createdAt,
      updatedAt: createdAt,
    }
    if (record.isReply) {
      result.rid = walineId(record.rootHaloName)
      result.pid = walineId(record.parentHaloName ?? record.rootHaloName)
    }
    return result
  })
  return {
    type: 'waline',
    version: 1,
    time: Date.now(),
    tables: ['Comment'],
    data: { Comment: comments },
  }
}
