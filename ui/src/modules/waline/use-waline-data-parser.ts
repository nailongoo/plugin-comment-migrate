import { parseJsonFile } from '@/composables/read-json-file'
import type { MigrateData } from '@/types'
import { extractWalineComments, parseWalineComments } from './parse-waline-comments'

interface UseWalineDataParserReturn {
  parse: () => Promise<MigrateData>
}

export function useWalineDataParser(file: File): UseWalineDataParserReturn {
  return {
    parse: () =>
      parseJsonFile(file, (payload) => parseWalineComments(extractWalineComments(payload))),
  }
}
