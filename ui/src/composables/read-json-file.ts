import type { MigrateComment, MigrateData, MigrateReply } from '@/types'

/** Read a user-selected export file and run a pure parser over its JSON. */
export function parseJsonFile(
  file: File,
  parser: (payload: unknown) => (MigrateComment | MigrateReply)[],
): Promise<MigrateData> {
  return new Promise<MigrateData>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const payload: unknown = JSON.parse(event.target?.result as string)
        resolve({ comments: parser(payload) })
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)))
      }
    }
    reader.onerror = () => reject(new Error('读取文件失败'))
    reader.readAsText(file)
  })
}
