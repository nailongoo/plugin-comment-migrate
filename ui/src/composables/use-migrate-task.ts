import type { MigrateComment, MigrateData, MigrateReply } from '@/types'
import { coreApiClient, type Comment, type Reply } from '@halo-dev/api-client'

export interface MigrateRequestTask<T> {
  item: T
  run: () => Promise<unknown>
}

export interface MigrateTaskFailure {
  name: string
  kind: string
  message: string
}

export interface MigrateRunResult {
  total: number
  succeeded: number
  failures: MigrateTaskFailure[]
}

class CommentTask implements MigrateRequestTask<MigrateComment> {
  item: MigrateComment
  constructor(item: MigrateComment) {
    this.item = item
  }

  async run() {
    return coreApiClient.content.comment.createComment({
      comment: this.item as Comment,
    })
  }
}

class ReplyTask implements MigrateRequestTask<MigrateReply> {
  item: MigrateReply
  constructor(item: MigrateReply) {
    this.item = item
  }

  async run() {
    return coreApiClient.content.reply.createReply({
      reply: this.item as Reply,
    })
  }
}

export function createCommentAndReplyTasks(
  data: MigrateData,
): MigrateRequestTask<MigrateComment | MigrateReply>[] {
  const comments = data.comments || []
  // Comments must exist before their replies are created, so top-level
  // comments always come first. (The previous implementation checked
  // `comment instanceof Comment`, but Comment is a type-only import, so
  // that check threw at runtime and no import could ever start.)
  const topLevel = comments.filter((item) => item.kind === 'Comment')
  const replies = comments.filter((item) => item.kind !== 'Comment')
  return [
    ...topLevel.map((item) => new CommentTask(item as MigrateComment)),
    ...replies.map((item) => new ReplyTask(item as MigrateReply)),
  ]
}

function failureMessage(error: unknown): string {
  const response = (error as { response?: { data?: { detail?: string; title?: string } } })
    ?.response
  return (
    response?.data?.detail ||
    response?.data?.title ||
    (error instanceof Error ? error.message : String(error))
  )
}

async function runBatch(
  tasks: MigrateRequestTask<MigrateComment | MigrateReply>[],
  concurrency: number,
  onProgress?: (done: number, total: number) => void,
  progressOffset = 0,
  progressTotal = tasks.length,
): Promise<MigrateTaskFailure[]> {
  const failures: MigrateTaskFailure[] = []
  let index = 0
  let done = 0
  const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, async () => {
    for (;;) {
      const current = index++
      if (current >= tasks.length) {
        return
      }
      const task = tasks[current]
      try {
        await task.run()
      } catch (error) {
        failures.push({
          name: task.item.metadata.name,
          kind: task.item.kind,
          message: failureMessage(error),
        })
      } finally {
        done++
        onProgress?.(progressOffset + done, progressTotal)
      }
    }
  })
  await Promise.all(workers)
  return failures
}

/**
 * Import comments first, then replies, collecting per-item failures
 * instead of aborting (or falsely reporting success) on the first error.
 * Failed replies are retried once, since a reply can fail simply because
 * its parent comment had not finished being created yet.
 */
export async function runMigrateTasks(
  data: MigrateData,
  onProgress?: (done: number, total: number) => void,
): Promise<MigrateRunResult> {
  const tasks = createCommentAndReplyTasks(data)
  const commentTasks = tasks.filter((task) => task.item.kind === 'Comment')
  const replyTasks = tasks.filter((task) => task.item.kind !== 'Comment')

  const failures: MigrateTaskFailure[] = []
  failures.push(...(await runBatch(commentTasks, 5, onProgress, 0, tasks.length)))
  const replyFailures = await runBatch(replyTasks, 5, onProgress, commentTasks.length, tasks.length)

  if (replyFailures.length > 0) {
    const failedNames = new Set(replyFailures.map((failure) => failure.name))
    const retryTasks = replyTasks.filter((task) => failedNames.has(task.item.metadata.name))
    const retryFailures = await runBatch(retryTasks, 2)
    failures.push(...retryFailures)
  }

  return {
    total: tasks.length,
    succeeded: tasks.length - failures.length,
    failures,
  }
}
