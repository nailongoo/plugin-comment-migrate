import type { Comment, Reply } from '@halo-dev/api-client'
import type {
  ExportOptions,
  ExportReport,
  HaloExportData,
  NormalizedComment,
  NormalizedExport,
} from './types'

interface SubjectInfo {
  pageUrl: string
  pageTitle: string
  resolved: boolean
}

/** Extract the path (+query) from a permalink that may be absolute or relative. */
export function permalinkToPath(permalink: string | undefined | null): string | undefined {
  if (!permalink) {
    return undefined
  }
  try {
    const url = new URL(permalink, 'https://halo.invalid')
    return url.pathname + url.search
  } catch {
    return permalink.startsWith('/') ? permalink : `/${permalink}`
  }
}

function buildSubjectMap(data: HaloExportData): Map<string, SubjectInfo> {
  const map = new Map<string, SubjectInfo>()
  for (const post of data.posts) {
    const pageUrl = permalinkToPath(post.status?.permalink) ?? `/archives/${post.spec.slug}`
    map.set(`Post/${post.metadata.name}`, {
      pageUrl,
      pageTitle: post.spec.title ?? '',
      resolved: true,
    })
  }
  for (const page of data.singlePages) {
    const pageUrl = permalinkToPath(page.status?.permalink) ?? `/${page.spec.slug}`
    map.set(`SinglePage/${page.metadata.name}`, {
      pageUrl,
      pageTitle: page.spec.title ?? '',
      resolved: true,
    })
  }
  return map
}

function resolveSubject(
  kind: string,
  name: string,
  subjects: Map<string, SubjectInfo>,
  unknownSubjects: Set<string>,
): SubjectInfo {
  const found = subjects.get(`${kind}/${name}`)
  if (found) {
    return found
  }
  // Well-known plugin subjects that are not Post/SinglePage extensions.
  if (kind === 'Plugin' && name === 'PluginLinks') {
    return { pageUrl: '/links', pageTitle: '友情链接', resolved: true }
  }
  if (kind === 'Moment') {
    return { pageUrl: `/moments/${name}`, pageTitle: '', resolved: true }
  }
  if (kind === 'Post' || kind === 'SinglePage') {
    // The subject extension was deleted after the comment was created.
    // Keep the comment and fall back to a path derived from its name so
    // nothing is silently lost; the report flags it for manual fixing.
    unknownSubjects.add(`${kind}/${name}`)
    return {
      pageUrl: kind === 'Post' ? `/archives/${name}` : `/${name}`,
      pageTitle: '',
      resolved: false,
    }
  }
  unknownSubjects.add(`${kind}/${name}`)
  return { pageUrl: `/${kind.toLowerCase()}/${name}`, pageTitle: '', resolved: false }
}

function applyUrlRewrite(pageUrl: string, options: ExportOptions): string {
  const from = options.urlReplaceFrom.trim()
  if (!from) {
    return pageUrl
  }
  return pageUrl.startsWith(from)
    ? options.urlReplaceTo.trim() + pageUrl.slice(from.length)
    : pageUrl
}

interface OwnerInfo {
  nick: string
  email: string
  link: string
  avatar?: string
}

function resolveOwner(
  owner: Comment['spec']['owner'],
  usersByName: Map<string, HaloExportData['users'][number]>,
): OwnerInfo {
  const annotations = owner.annotations ?? {}
  if (owner.kind === 'Email') {
    return {
      nick: owner.displayName || owner.name,
      email: owner.name,
      link: annotations.website ?? '',
      avatar: annotations.avatar,
    }
  }
  if (owner.kind === 'User') {
    const user = usersByName.get(owner.name)
    return {
      nick: owner.displayName || user?.spec.displayName || owner.name,
      email: user?.spec.email ?? '',
      link: annotations.website ?? '',
      avatar: annotations.avatar ?? user?.spec.avatar,
    }
  }
  // Unknown owner kinds (custom plugins): keep whatever identity is there.
  return {
    nick: owner.displayName || owner.name,
    email: owner.name.includes('@') ? owner.name : '',
    link: annotations.website ?? '',
    avatar: annotations.avatar,
  }
}

function creationDate(
  spec: { creationTime?: string },
  metadata: { creationTimestamp?: string | null },
): Date {
  const value = spec.creationTime ?? metadata.creationTimestamp
  const date = value ? new Date(value) : new Date(0)
  return Number.isNaN(date.getTime()) ? new Date(0) : date
}

export function normalizeHaloComments(
  data: HaloExportData,
  options: ExportOptions,
): NormalizedExport {
  const report: ExportReport = {
    totalComments: data.comments.length,
    totalReplies: data.replies.length,
    exported: 0,
    skippedPending: 0,
    skippedHidden: 0,
    skippedDeleted: 0,
    skippedOrphanReplies: 0,
    missingEmails: 0,
    unknownSubjects: [],
    warnings: [],
  }
  const subjects = buildSubjectMap(data)
  const usersByName = new Map(data.users.map((user) => [user.metadata.name, user]))
  const unknownSubjects = new Set<string>()

  const accepted = (approved: boolean, hidden: boolean): boolean => {
    if (!approved && !options.includePending) {
      report.skippedPending++
      return false
    }
    if (hidden && !options.includeHidden) {
      report.skippedHidden++
      return false
    }
    return true
  }

  const records: NormalizedComment[] = []
  const exportedCommentNames = new Set<string>()
  const subjectByCommentName = new Map<string, SubjectInfo & { kind: string }>()

  const sortedComments = [...data.comments].sort(
    (a, b) =>
      creationDate(a.spec, a.metadata).getTime() - creationDate(b.spec, b.metadata).getTime(),
  )

  for (const comment of sortedComments) {
    if (comment.metadata.deletionTimestamp) {
      report.skippedDeleted++
      continue
    }
    const subject = resolveSubject(
      comment.spec.subjectRef.kind,
      comment.spec.subjectRef.name,
      subjects,
      unknownSubjects,
    )
    subjectByCommentName.set(comment.metadata.name, {
      ...subject,
      kind: comment.spec.subjectRef.kind,
    })
    if (!accepted(comment.spec.approved, comment.spec.hidden)) {
      continue
    }
    const owner = resolveOwner(comment.spec.owner, usersByName)
    if (!owner.email) {
      report.missingEmails++
    }
    exportedCommentNames.add(comment.metadata.name)
    records.push({
      haloName: comment.metadata.name,
      isReply: false,
      rootHaloName: comment.metadata.name,
      pageUrl: applyUrlRewrite(subject.pageUrl, options),
      pageTitle: subject.pageTitle,
      subjectKind: comment.spec.subjectRef.kind,
      nick: owner.nick,
      email: owner.email,
      link: owner.link,
      avatar: owner.avatar,
      raw: comment.spec.raw ?? '',
      html: comment.spec.content ?? '',
      ua: options.stripIpAndUa ? '' : (comment.spec.userAgent ?? ''),
      ip: options.stripIpAndUa ? '' : (comment.spec.ipAddress ?? ''),
      createdAt: creationDate(comment.spec, comment.metadata),
      approved: comment.spec.approved,
      hidden: comment.spec.hidden,
      top: comment.spec.top ?? false,
    })
  }

  const sortedReplies = [...data.replies].sort(
    (a, b) =>
      creationDate(a.spec, a.metadata).getTime() - creationDate(b.spec, b.metadata).getTime(),
  )

  // First pass decides which replies survive, so quoteReply can be
  // re-pointed at the root when the quoted reply itself was filtered out.
  const survivingReplies: Reply[] = []
  for (const reply of sortedReplies) {
    if (reply.metadata.deletionTimestamp) {
      report.skippedDeleted++
      continue
    }
    if (!exportedCommentNames.has(reply.spec.commentName)) {
      report.skippedOrphanReplies++
      continue
    }
    if (!accepted(reply.spec.approved, reply.spec.hidden)) {
      continue
    }
    survivingReplies.push(reply)
  }
  const survivingReplyNames = new Set(survivingReplies.map((r) => r.metadata.name))

  for (const reply of survivingReplies) {
    const subject = subjectByCommentName.get(reply.spec.commentName)
    const owner = resolveOwner(reply.spec.owner, usersByName)
    if (!owner.email) {
      report.missingEmails++
    }
    const quoted = reply.spec.quoteReply
    records.push({
      haloName: reply.metadata.name,
      isReply: true,
      rootHaloName: reply.spec.commentName,
      parentHaloName: quoted && survivingReplyNames.has(quoted) ? quoted : reply.spec.commentName,
      pageUrl: applyUrlRewrite(subject?.pageUrl ?? '/', options),
      pageTitle: subject?.pageTitle ?? '',
      subjectKind: subject?.kind ?? 'Post',
      nick: owner.nick,
      email: owner.email,
      link: owner.link,
      avatar: owner.avatar,
      raw: reply.spec.raw ?? '',
      html: reply.spec.content ?? '',
      ua: options.stripIpAndUa ? '' : (reply.spec.userAgent ?? ''),
      ip: options.stripIpAndUa ? '' : (reply.spec.ipAddress ?? ''),
      createdAt: creationDate(reply.spec, reply.metadata),
      approved: reply.spec.approved,
      hidden: reply.spec.hidden,
      top: reply.spec.top ?? false,
    })
  }

  records.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
  report.exported = records.length
  report.unknownSubjects = [...unknownSubjects]
  if (report.unknownSubjects.length > 0) {
    report.warnings.push(
      `有 ${report.unknownSubjects.length} 个评论所属页面无法解析（文章或页面可能已被删除），已按名称生成占位路径，请在导入前手动核对：${report.unknownSubjects.join(', ')}`,
    )
  }
  if (report.missingEmails > 0) {
    report.warnings.push(
      `有 ${report.missingEmails} 条评论无法确定邮箱（注册用户未填写邮箱等），导出时邮箱为空。`,
    )
  }
  if (report.skippedOrphanReplies > 0) {
    report.warnings.push(
      `有 ${report.skippedOrphanReplies} 条回复因所属评论不存在或被过滤而未导出。`,
    )
  }

  return { records, report }
}

/** Pick the body for a target format according to the export options. */
export function pickContent(
  record: NormalizedComment,
  format: 'artalk' | 'twikoo' | 'waline',
  options: ExportOptions,
): string {
  if (options.contentFormat === 'raw') {
    return record.raw || record.html
  }
  if (options.contentFormat === 'html') {
    return record.html || record.raw
  }
  // auto: Twikoo stores rendered HTML, Artalk/Waline store Markdown.
  return format === 'twikoo' ? record.html || record.raw : record.raw || record.html
}
