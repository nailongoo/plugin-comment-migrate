import { parseJsonFile } from '@/composables/read-json-file'
import type { MigrateData } from '@/types'
import { parseArtalkComments } from './parse-artalk-comments'
import type { Data } from './types'

interface UseArtalkDataParserReturn {
  parse: () => Promise<MigrateData>
}

export function useArtalkDataParser(file: File): UseArtalkDataParserReturn {
  return {
    parse: () => parseJsonFile(file, (payload) => parseArtalkComments(payload as Data[])),
  }
}
