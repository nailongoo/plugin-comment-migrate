import { pickContent } from './normalize'
import type { ExportOptions, NormalizedComment } from './types'

/**
 * Twikoo comment record, matching its admin export/import JSON.
 * `_id` is preserved on import and may be any unique string; `pid` is
 * the direct parent and `rid` the top-level comment (both omitted for
 * root comments). `comment` stores rendered HTML, `markdown` the raw
 * source (Twikoo 2.0+). created/updated are millisecond epoch numbers —
 * ISO strings would be stored verbatim and break ordering, because the
 * importer performs no type conversion or sanitization.
 */
export interface TwikooExportRecord {
  _id: string
  nick: string
  mail: string
  link: string
  avatar?: string
  ua: string
  ip: string
  master: boolean
  url: string
  href: string
  title: string
  comment: string
  markdown: string
  pid?: string
  rid?: string
  top: boolean
  isSpam: boolean
  like: string[]
  ups: string[]
  downs: string[]
  created: number
  updated: number
}

export function twikooId(haloName: string): string {
  return `halo-${haloName.replace(/[^A-Za-z0-9_-]/g, '-')}`
}

export function convertToTwikoo(
  records: NormalizedComment[],
  options: ExportOptions,
): TwikooExportRecord[] {
  const adminEmail = options.adminEmail.trim().toLowerCase()
  const siteUrl = options.siteUrl.replace(/\/$/, '')
  return records.map((record) => {
    const result: TwikooExportRecord = {
      _id: twikooId(record.haloName),
      nick: record.nick,
      mail: record.email,
      link: record.link,
      ua: record.ua,
      ip: record.ip,
      // Only the blog owner is "master"; other registered Halo users are not.
      master: adminEmail !== '' && record.email.toLowerCase() === adminEmail,
      url: record.pageUrl,
      href: siteUrl ? `${siteUrl}${record.pageUrl}` : record.pageUrl,
      title: record.pageTitle,
      comment: pickContent(record, 'twikoo', options),
      markdown: record.raw,
      top: record.top,
      // Twikoo's only visibility switch: pending and hidden Halo
      // comments both become spam (invisible to visitors).
      isSpam: !record.approved || record.hidden,
      // Like counts are uid arrays in Twikoo; Halo's counter cannot be
      // migrated losslessly, so export empty arrays instead of faking uids.
      like: [],
      ups: [],
      downs: [],
      created: record.createdAt.getTime(),
      updated: record.createdAt.getTime(),
    }
    if (record.avatar) {
      result.avatar = record.avatar
    }
    if (record.isReply) {
      result.rid = twikooId(record.rootHaloName)
      result.pid = twikooId(record.parentHaloName ?? record.rootHaloName)
    }
    return result
  })
}
