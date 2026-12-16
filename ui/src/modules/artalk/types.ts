/**
 * One record from an Artalk export (.artrans / JSON). Older exports use
 * strings for every field; newer ones use numbers/booleans for ids and
 * flags, so both are accepted and normalized by the parser.
 */
export interface Data {
  id: string | number
  rid: string | number
  content: string
  ua: string
  ip: string
  is_collapsed: string | number | boolean
  is_pending: string | number | boolean
  is_pinned: string | number | boolean
  vote_up: string | number
  vote_down: string | number
  created_at: string
  updated_at: string
  nick: string
  email: string
  link: string
  badge_name: string
  badge_color: string
  page_key: string
  page_title: string
  page_admin_only: string | number | boolean
  site_name: string
  site_urls: string
  commentName?: string
  quoteReply?: string
}
