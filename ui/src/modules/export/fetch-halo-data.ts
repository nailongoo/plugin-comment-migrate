import { coreApiClient } from '@halo-dev/api-client'
import type { HaloExportData } from './types'

export interface FetchProgress {
  /** Human-readable label of what is being fetched, e.g. 评论 */
  label: string
  fetched: number
  total: number
}

const PAGE_SIZE = 500

interface Page<T> {
  items: T[]
  total: number
  hasNext: boolean
}

async function fetchAll<T>(
  label: string,
  fetchPage: (page: number, size: number) => Promise<Page<T>>,
  onProgress?: (progress: FetchProgress) => void,
): Promise<T[]> {
  const all: T[] = []
  let page = 1
  for (;;) {
    const result = await fetchPage(page, PAGE_SIZE)
    all.push(...result.items)
    onProgress?.({ label, fetched: all.length, total: result.total })
    if (!result.hasNext || result.items.length === 0) {
      return all
    }
    page++
  }
}

/**
 * Pull every comment, reply, post, single page and user from Halo.
 * Posts/pages/users are only needed to resolve page URLs, titles and
 * registered-user emails; failures there degrade to warnings upstream
 * rather than aborting the whole export, so they are fetched best-effort.
 */
export async function fetchHaloExportData(
  onProgress?: (progress: FetchProgress) => void,
): Promise<{ data: HaloExportData; warnings: string[] }> {
  const warnings: string[] = []

  const comments = await fetchAll(
    '评论',
    async (page, size) => {
      const { data } = await coreApiClient.content.comment.listComment({ page, size })
      return data
    },
    onProgress,
  )
  const replies = await fetchAll(
    '回复',
    async (page, size) => {
      const { data } = await coreApiClient.content.reply.listReply({ page, size })
      return data
    },
    onProgress,
  )

  const bestEffort = async <T>(label: string, run: () => Promise<T[]>): Promise<T[]> => {
    try {
      return await run()
    } catch (error) {
      warnings.push(
        `${label}列表读取失败（${error instanceof Error ? error.message : String(error)}），相关评论的页面路径或邮箱可能不完整。`,
      )
      return []
    }
  }

  const posts = await bestEffort('文章', () =>
    fetchAll(
      '文章',
      async (page, size) => {
        const { data } = await coreApiClient.content.post.listPost({ page, size })
        return data
      },
      onProgress,
    ),
  )
  const singlePages = await bestEffort('独立页面', () =>
    fetchAll(
      '独立页面',
      async (page, size) => {
        const { data } = await coreApiClient.content.singlePage.listSinglePage({
          page,
          size,
        })
        return data
      },
      onProgress,
    ),
  )
  const users = await bestEffort('用户', () =>
    fetchAll(
      '用户',
      async (page, size) => {
        const { data } = await coreApiClient.user.listUser({ page, size })
        return data
      },
      onProgress,
    ),
  )

  return { data: { comments, replies, posts, singlePages, users }, warnings }
}
