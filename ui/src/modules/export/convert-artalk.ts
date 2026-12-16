import { pickContent } from './normalize'
import type { ExportOptions, NormalizedComment } from './types'

/**
 * Artalk transfer record (.artrans). Per Artalk's Artran entity every
 * field is a JSON string — including ids, booleans ("true"/"false") and
 * vote counts. `rid` points at the direct parent, root comments use
 * "0". Ids are remapped on import, so any unique strings work; Halo
 * names are prefixed to stay unique and recognizable.
 *
 * Importer pitfalls this converter guards against:
 * - a record with empty site_name or page_key is skipped by the
 *   importer, which misaligns the rid/time mapping of later records,
 *   so both are always filled;
 * - created_at must carry a timezone offset, otherwise it is read in
 *   the Artalk server's local timezone (unparseable values silently
 *   become the zero time).
 */
export interface ArtalkExportRecord {
  id: string
  rid: string
  content: string
  ua: string
  ip: string
  is_collapsed: string
  is_pending: string
  is_pinned: string
  vote_up: string
  vote_down: string
  created_at: string
  updated_at: string
  nick: string
  email: string
  link: string
  badge_name: string
  badge_color: string
  page_key: string
  page_title: string
  page_admin_only: string
  site_name: string
  site_urls: string
}

export function artalkId(haloName: string): string {
  return `halo-${haloName}`
}

function formatArtalkTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return (
    `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ` +
    `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} +0000`
  )
}

function resolveSiteName(options: ExportOptions): string {
  if (options.siteName.trim()) {
    return options.siteName.trim()
  }
  try {
    return new URL(options.siteUrl).hostname || 'Halo'
  } catch {
    return 'Halo'
  }
}

export function convertToArtalk(
  records: NormalizedComment[],
  options: ExportOptions,
): ArtalkExportRecord[] {
  const siteName = resolveSiteName(options)
  const adminEmail = options.adminEmail.trim().toLowerCase()
  return records.map((record) => {
    const createdAt = formatArtalkTime(record.createdAt)
    const isAdmin = adminEmail !== '' && record.email.toLowerCase() === adminEmail
    return {
      id: artalkId(record.haloName),
      rid: record.parentHaloName ? artalkId(record.parentHaloName) : '0',
      content: pickContent(record, 'artalk', options),
      ua: record.ua,
      ip: record.ip,
      // Artalk has no "hidden" state: is_collapsed only folds a comment.
      // Hidden Halo comments are exported as pending so they stay
      // invisible after import instead of becoming public.
      is_collapsed: 'false',
      is_pending: String(!record.approved || record.hidden),
      is_pinned: String(record.top),
      vote_up: '0',
      vote_down: '0',
      created_at: createdAt,
      updated_at: createdAt,
      nick: record.nick,
      email: record.email,
      link: record.link,
      badge_name: isAdmin ? '博主' : '',
      badge_color: isAdmin ? '#FF716D' : '',
      page_key: record.pageUrl || '/',
      page_title: record.pageTitle,
      page_admin_only: 'false',
      site_name: siteName,
      site_urls: options.siteUrl,
    }
  })
}
