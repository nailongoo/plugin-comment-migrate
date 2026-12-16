import type { Comment, Post, Reply, SinglePage, User } from '@halo-dev/api-client'

/** Raw Halo extensions fetched from the Console APIs, before any conversion. */
export interface HaloExportData {
  comments: Comment[]
  replies: Reply[]
  posts: Post[]
  singlePages: SinglePage[]
  users: User[]
}

export type ExportFormat = 'artalk' | 'twikoo' | 'waline' | 'halo-json'

export interface ExportOptions {
  /** Site display name written into formats that carry one (Artalk). */
  siteName: string
  /** Site origin, e.g. https://example.com — used by Artalk site_urls. */
  siteUrl: string
  /**
   * Blog owner's email. Matching comments are marked as the owner's
   * (Twikoo `master`, Artalk badge). Leave empty to skip marking.
   */
  adminEmail: string
  /** Export comments that are still waiting for moderation. */
  includePending: boolean
  /** Export comments hidden from the public site. */
  includeHidden: boolean
  /**
   * Which body to export. `auto` uses the raw (Markdown-ish) body for
   * Artalk/Waline and the rendered HTML for Twikoo, matching what each
   * system stores natively.
   */
  contentFormat: 'auto' | 'raw' | 'html'
  /** Clear IP address and user-agent from the exported file. */
  stripIpAndUa: boolean
  /**
   * Optional page-path rewrite applied to every exported page URL, e.g.
   * from `/archives/` to `/posts/` when the new static site uses a
   * different permalink structure.
   */
  urlReplaceFrom: string
  urlReplaceTo: string
}

export const defaultExportOptions: ExportOptions = {
  siteName: '',
  siteUrl: '',
  adminEmail: '',
  includePending: true,
  includeHidden: false,
  contentFormat: 'auto',
  stripIpAndUa: false,
  urlReplaceFrom: '',
  urlReplaceTo: '',
}

/**
 * One comment or reply, flattened from Halo's Comment/Reply pair into a
 * single shape that every target converter consumes.
 */
export interface NormalizedComment {
  /** Halo metadata.name, unique across comments and replies. */
  haloName: string
  isReply: boolean
  /** metadata.name of the top-level comment this record belongs to. */
  rootHaloName: string
  /** metadata.name of the record being replied to (root or quoted reply). */
  parentHaloName?: string
  /** Page path the comment belongs to, e.g. /archives/hello */
  pageUrl: string
  pageTitle: string
  /** Halo subject kind: Post, SinglePage, Moment, Plugin, ... */
  subjectKind: string
  nick: string
  email: string
  link: string
  avatar?: string
  /** Original body as submitted (usually Markdown or plain text). */
  raw: string
  /** Rendered HTML body. */
  html: string
  ua: string
  ip: string
  createdAt: Date
  approved: boolean
  hidden: boolean
  top: boolean
}

export interface ExportReport {
  totalComments: number
  totalReplies: number
  exported: number
  skippedPending: number
  skippedHidden: number
  skippedDeleted: number
  /** Replies dropped because their top-level comment is missing or filtered out. */
  skippedOrphanReplies: number
  /** Records whose email could not be determined (exported with an empty mail). */
  missingEmails: number
  /** Subject kinds that could not be resolved to a real page URL. */
  unknownSubjects: string[]
  warnings: string[]
}

export interface NormalizedExport {
  records: NormalizedComment[]
  report: ExportReport
}
