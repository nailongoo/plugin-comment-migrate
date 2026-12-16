import { convertToArtalk } from './convert-artalk'
import { convertToTwikoo } from './convert-twikoo'
import { convertToWaline } from './convert-waline'
import type {
  ExportFormat,
  ExportOptions,
  ExportReport,
  HaloExportData,
  NormalizedComment,
} from './types'

export interface BuiltExportFile {
  filename: string
  content: string
  mimeType: string
}

function dateStamp(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
}

export const exportFormatMeta: Record<
  ExportFormat,
  { label: string; description: string; extension: string }
> = {
  artalk: {
    label: 'Artalk',
    description:
      '生成 .artrans 数据文件，Artalk 后台「迁移」或 artalk import 导入（重复导入会翻倍，只导一次）',
    extension: 'artrans',
  },
  twikoo: {
    label: 'Twikoo',
    description: '生成 Twikoo 评论 JSON，在 Twikoo 管理面板「导入」中选择 Twikoo 格式导入',
    extension: 'json',
  },
  waline: {
    label: 'Waline',
    description: '生成 Waline 导出 JSON，后台「数据迁移」导入（会清空目标站全部评论，先备份）',
    extension: 'json',
  },
  'halo-json': {
    label: 'Halo 原始 JSON',
    description: '无损备份：完整的 Comment / Reply / 文章 / 页面 / 用户原始数据',
    extension: 'json',
  },
}

export function buildExportFile(
  format: ExportFormat,
  records: NormalizedComment[],
  options: ExportOptions,
  rawData?: HaloExportData,
  report?: ExportReport,
): BuiltExportFile {
  const stamp = dateStamp()
  switch (format) {
    case 'artalk':
      return {
        filename: `halo-comments-artalk-${stamp}.artrans`,
        content: JSON.stringify(convertToArtalk(records, options), null, 2),
        mimeType: 'application/json',
      }
    case 'twikoo':
      return {
        filename: `halo-comments-twikoo-${stamp}.json`,
        content: JSON.stringify(convertToTwikoo(records, options), null, 2),
        mimeType: 'application/json',
      }
    case 'waline':
      return {
        filename: `halo-comments-waline-${stamp}.json`,
        content: JSON.stringify(convertToWaline(records, options), null, 2),
        mimeType: 'application/json',
      }
    case 'halo-json':
      return {
        filename: `halo-comments-backup-${stamp}.json`,
        content: JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            source: 'plugin-comment-migrate',
            options,
            report,
            data: rawData,
          },
          null,
          2,
        ),
        mimeType: 'application/json',
      }
  }
}

export function downloadTextFile(file: BuiltExportFile): void {
  const blob = new Blob([file.content], { type: `${file.mimeType};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = file.filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
