<script setup lang="ts">
import {
  buildExportFile,
  downloadTextFile,
  exportFormatMeta,
} from '@/modules/export/build-export-file'
import { fetchHaloExportData, type FetchProgress } from '@/modules/export/fetch-halo-data'
import { normalizeHaloComments } from '@/modules/export/normalize'
import {
  defaultExportOptions,
  type ExportFormat,
  type ExportOptions,
  type HaloExportData,
} from '@/modules/export/types'
import { Toast, VAlert, VButton, VCard, VSpace, VSwitch } from '@halo-dev/components'
import { computed, reactive, ref } from 'vue'

const formats = Object.keys(exportFormatMeta) as ExportFormat[]
/** A single format, or every format at once. */
type FormatSelection = ExportFormat | 'all'
const selectedFormat = ref<FormatSelection>('artalk')

const selectionCards = computed(() => [
  ...formats.map((format) => ({
    value: format as FormatSelection,
    label: exportFormatMeta[format].label,
    description: exportFormatMeta[format].description,
  })),
  {
    value: 'all' as FormatSelection,
    label: '全部格式',
    description: '一次下载 Artalk、Twikoo、Waline 与 Halo 原始备份共四个文件',
  },
])

// Only show the options the selected format actually uses. The Halo raw
// backup contains unfiltered data, so no option applies to it alone.
const showSiteName = computed(() => ['artalk', 'all'].includes(selectedFormat.value))
const showSiteUrl = computed(() => ['artalk', 'twikoo', 'all'].includes(selectedFormat.value))
const showAdminEmail = computed(() => ['artalk', 'twikoo', 'all'].includes(selectedFormat.value))
const showRecordOptions = computed(() => selectedFormat.value !== 'halo-json')

const options = reactive<ExportOptions>({
  ...defaultExportOptions,
  siteUrl: window.location.origin,
})

const loading = ref(false)
const progress = ref<FetchProgress>()
const rawData = ref<HaloExportData>()
const fetchWarnings = ref<string[]>([])
const loadError = ref<string>()

const normalized = computed(() =>
  rawData.value ? normalizeHaloComments(rawData.value, options) : undefined,
)

const stats = computed(() => {
  if (!rawData.value) {
    return []
  }
  const pending =
    rawData.value.comments.filter((c) => !c.spec.approved).length +
    rawData.value.replies.filter((r) => !r.spec.approved).length
  const hidden =
    rawData.value.comments.filter((c) => c.spec.hidden).length +
    rawData.value.replies.filter((r) => r.spec.hidden).length
  return [
    { label: '评论', value: rawData.value.comments.length },
    { label: '回复', value: rawData.value.replies.length },
    { label: '文章', value: rawData.value.posts.length },
    { label: '独立页面', value: rawData.value.singlePages.length },
    { label: '待审核', value: pending },
    { label: '已隐藏', value: hidden },
  ]
})

async function handleLoad() {
  loading.value = true
  loadError.value = undefined
  progress.value = undefined
  try {
    const result = await fetchHaloExportData((value) => {
      progress.value = value
    })
    rawData.value = result.data
    fetchWarnings.value = result.warnings
    Toast.success('评论数据加载完成')
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : String(error)
  } finally {
    loading.value = false
  }
}

function handleDownload(format: ExportFormat) {
  if (!rawData.value || !normalized.value) {
    return
  }
  const file = buildExportFile(
    format,
    normalized.value.records,
    options,
    rawData.value,
    normalized.value.report,
  )
  downloadTextFile(file)
  Toast.success(`已生成 ${file.filename}`)
}

function handleDownloadSelected() {
  if (selectedFormat.value === 'all') {
    // Sequential clicks; browsers may ask to allow multiple downloads.
    formats.forEach((format, index) => {
      window.setTimeout(() => handleDownload(format), index * 400)
    })
    return
  }
  handleDownload(selectedFormat.value)
}

const downloadLabel = computed(() =>
  selectedFormat.value === 'all'
    ? '下载全部格式（4 个文件）'
    : `下载 ${exportFormatMeta[selectedFormat.value].label} 导出文件`,
)
</script>

<template>
  <div class=":uno: flex flex-col gap-4">
    <VAlert title="导出说明" type="info" :closable="false">
      <template #description>
        <ul class=":uno: ml-2 list-inside list-disc space-y-1">
          <li>
            导出的是 Halo 内置评论（Comment / Reply），页面路径取文章与独立页面的
            permalink，回复的层级关系（根评论 / 被回复的回复）会完整保留。
          </li>
          <li>导出文件包含评论者的邮箱、IP 与 UA，请妥善保管；不需要时可开启下方脱敏选项。</li>
          <li>建议同时下载一份 Halo 原始 JSON 作为无损备份，再导入目标评论系统验证。</li>
          <li>
            页面路径必须与新站评论组件实际使用的路径逐字一致（尾斜杠、.html
            后缀等），对不上整页评论都不会显示；新站改了路径规则时用下方路径替换。
          </li>
        </ul>
      </template>
    </VAlert>

    <VCard>
      <template #header>
        <div class=":uno: flex items-center justify-between">
          <span class=":uno: font-semibold">1. 加载 Halo 评论数据</span>
          <VButton type="secondary" :loading="loading" @click="handleLoad">
            {{ rawData ? '重新加载' : '加载数据' }}
          </VButton>
        </div>
      </template>
      <div v-if="loading" class=":uno: text-sm text-gray-500">
        正在读取{{ progress?.label ?? '数据' }}…
        <span v-if="progress">{{ progress.fetched }} / {{ progress.total }}</span>
      </div>
      <VAlert v-else-if="loadError" type="error" title="加载失败" :description="loadError" />
      <div v-else-if="rawData" class=":uno: grid grid-cols-3 gap-4 md:grid-cols-6">
        <div v-for="item in stats" :key="item.label" class=":uno: text-center">
          <div class=":uno: text-2xl font-semibold">{{ item.value }}</div>
          <div class=":uno: text-sm text-gray-500">{{ item.label }}</div>
        </div>
      </div>
      <div v-else class=":uno: text-sm text-gray-500">
        点击「加载数据」后，会分页读取全部评论、回复、文章、独立页面与用户。
      </div>
    </VCard>

    <VCard>
      <template #header>
        <span class=":uno: font-semibold">2. 选择导出格式与选项</span>
      </template>
      <div class=":uno: flex flex-col gap-5">
        <ul class=":uno: grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-5">
          <li
            v-for="card in selectionCards"
            :key="card.value"
            class=":uno: cursor-pointer rounded-lg p-4 ring-1 ring-gray-200 hover:bg-gray-100"
            :class="{ ':uno: !bg-gray-100 !ring-indigo-400': selectedFormat === card.value }"
            @click="selectedFormat = card.value"
          >
            <div class=":uno: font-semibold">{{ card.label }}</div>
            <div class=":uno: mt-1 line-clamp-3 text-sm text-gray-500">
              {{ card.description }}
            </div>
          </li>
        </ul>

        <div class=":uno: grid grid-cols-1 gap-4 md:grid-cols-2">
          <label v-if="showSiteName" class=":uno: flex flex-col gap-1 text-sm">
            <span>站点名称（Artalk 使用）</span>
            <input
              v-model="options.siteName"
              class=":uno: rounded border border-gray-300 px-3 py-2"
              placeholder="例如：我的博客"
            />
          </label>
          <label v-if="showSiteUrl" class=":uno: flex flex-col gap-1 text-sm">
            <span>站点地址（Artalk / Twikoo 使用）</span>
            <input
              v-model="options.siteUrl"
              class=":uno: rounded border border-gray-300 px-3 py-2"
              placeholder="https://example.com"
            />
          </label>
          <label v-if="showAdminEmail" class=":uno: flex flex-col gap-1 text-sm">
            <span>博主邮箱（标记博主评论，可选）</span>
            <input
              v-model="options.adminEmail"
              class=":uno: rounded border border-gray-300 px-3 py-2"
              placeholder="与博主评论相同的邮箱"
            />
          </label>
          <label v-if="showRecordOptions" class=":uno: flex flex-col gap-1 text-sm">
            <span>页面路径替换：原前缀</span>
            <input
              v-model="options.urlReplaceFrom"
              class=":uno: rounded border border-gray-300 px-3 py-2"
              placeholder="例如 /archives/"
            />
          </label>
          <label v-if="showRecordOptions" class=":uno: flex flex-col gap-1 text-sm">
            <span>页面路径替换：新前缀</span>
            <input
              v-model="options.urlReplaceTo"
              class=":uno: rounded border border-gray-300 px-3 py-2"
              placeholder="例如 /posts/"
            />
          </label>
          <label v-if="showRecordOptions" class=":uno: flex flex-col gap-1 text-sm">
            <span>评论内容格式</span>
            <select
              v-model="options.contentFormat"
              class=":uno: rounded border border-gray-300 px-3 py-2"
            >
              <option value="auto">自动（Artalk/Waline 用原文，Twikoo 用 HTML）</option>
              <option value="raw">始终使用原文（raw）</option>
              <option value="html">始终使用渲染后的 HTML</option>
            </select>
          </label>
        </div>

        <div v-if="!showRecordOptions" class=":uno: text-sm text-gray-500">
          Halo 原始备份包含全部评论与回复的原始数据，不受筛选与脱敏选项影响，无需设置选项。
        </div>
        <div v-if="showRecordOptions" class=":uno: flex flex-wrap gap-x-8 gap-y-3 text-sm">
          <label class=":uno: flex items-center gap-2">
            <VSwitch v-model="options.includePending" />
            包含待审核评论
          </label>
          <label class=":uno: flex items-center gap-2">
            <VSwitch v-model="options.includeHidden" />
            包含已隐藏评论
          </label>
          <label class=":uno: flex items-center gap-2">
            <VSwitch v-model="options.stripIpAndUa" />
            脱敏（清空 IP 与 UA）
          </label>
        </div>
      </div>
    </VCard>

    <VCard>
      <template #header>
        <span class=":uno: font-semibold">3. 预览并下载</span>
      </template>
      <div v-if="!normalized" class=":uno: text-sm text-gray-500">
        加载数据后，这里会显示将导出的条数与需要注意的问题。
      </div>
      <div v-else class=":uno: flex flex-col gap-3">
        <div v-if="selectedFormat === 'halo-json' && rawData" class=":uno: text-sm">
          备份将包含全部 <b>{{ rawData.comments.length }}</b> 条评论与
          <b>{{ rawData.replies.length }}</b> 条回复的原始数据。
        </div>
        <div v-else class=":uno: text-sm">
          将导出 <b>{{ normalized.report.exported }}</b> 条（评论与回复合计）
          <span v-if="normalized.report.skippedPending">
            ，跳过待审核 {{ normalized.report.skippedPending }} 条</span
          >
          <span v-if="normalized.report.skippedHidden">
            ，跳过已隐藏 {{ normalized.report.skippedHidden }} 条</span
          >
          <span v-if="normalized.report.skippedDeleted">
            ，跳过已删除 {{ normalized.report.skippedDeleted }} 条</span
          >
          <span v-if="normalized.report.skippedOrphanReplies">
            ，跳过孤立回复 {{ normalized.report.skippedOrphanReplies }} 条</span
          >
          。
        </div>
        <VAlert
          v-for="warning in [...fetchWarnings, ...normalized.report.warnings]"
          :key="warning"
          type="warning"
          :title="warning"
          :closable="false"
        />
        <VSpace>
          <VButton
            type="primary"
            :disabled="selectedFormat !== 'halo-json' && normalized.report.exported === 0"
            @click="handleDownloadSelected"
          >
            {{ downloadLabel }}
          </VButton>
        </VSpace>
      </div>
    </VCard>
  </div>
</template>
