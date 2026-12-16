import { parseJsonFile } from '@/composables/read-json-file'
import type { MigrateData } from '@/types'
import { parseTwikooComments } from './parse-twikoo-comments'
import type { Data } from './types'

interface UseTwikooDataParserReturn {
  parse: () => Promise<MigrateData>
}

export function useTwikooDataParser(file: File): UseTwikooDataParserReturn {
  return {
    parse: () =>
      parseJsonFile(file, (payload) => {
        if (!Array.isArray(payload)) {
          throw new Error('Twikoo 数据格式不正确：期望评论数组')
        }
        return parseTwikooComments(payload as Data[])
      }),
  }
}
