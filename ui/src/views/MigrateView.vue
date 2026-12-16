<script setup lang="ts">
import ExportPanel from '@/components/ExportPanel.vue'
import MigratePreview from '@/components/MigratePreview.vue'
import MigrateProvider from '@/components/MigrateProvider.vue'
import Steps, { type Step } from '@/components/Steps.vue'
import { runMigrateTasks } from '@/composables/use-migrate-task'
import { providerItems } from '@/modules/index'
import type { MigrateData, Provider } from '@/types'
import { Dialog, VPageHeader, VTabbar } from '@halo-dev/components'
import { computed, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import SolarTransferHorizontalBoldDuotone from '~icons/solar/transfer-horizontal-bold-duotone'

const activeTab = ref<string>('import')
const tabItems = [
  { id: 'import', label: '导入到 Halo' },
  { id: 'export', label: '从 Halo 导出' },
]

const migrateData = ref<MigrateData>()
const activeProvider = ref<Provider>()
const handleSelectProvider = (provider: Provider) => {
  activeProvider.value = provider
  migrateData.value = undefined
}
const disabledProviderView = computed(() => !activeProvider.value)
const disabledImportDataView = computed(() => !migrateData.value || !activeProvider.value)

const importLoading = ref(false)
const importProgress = ref<{ done: number; total: number }>()

async function handleImport() {
  if (!migrateData.value || importLoading.value) {
    return
  }
  importLoading.value = true
  importProgress.value = undefined
  const beforeUnload = (event: BeforeUnloadEvent) => {
    event.preventDefault()
    event.returnValue = ''
  }
  window.addEventListener('beforeunload', beforeUnload)
  try {
    const result = await runMigrateTasks(migrateData.value, (done, total) => {
      importProgress.value = { done, total }
    })
    if (result.failures.length === 0) {
      Dialog.success({
        title: '导入完成',
        description: `共导入 ${result.succeeded} 条评论与回复。`,
      })
    } else {
      const preview = result.failures
        .slice(0, 5)
        .map((failure) => `${failure.kind} ${failure.name}：${failure.message}`)
        .join('\n')
      Dialog.warning({
        title: '导入完成（部分失败）',
        description:
          `成功 ${result.succeeded} 条，失败 ${result.failures.length} 条。` +
          (result.failures.length > 5 ? `\n前 5 条失败原因：\n${preview}` : `\n${preview}`),
      })
    }
  } catch (error) {
    Dialog.error({
      title: '导入失败',
      description: error instanceof Error ? error.message : String(error),
    })
  } finally {
    importLoading.value = false
    window.removeEventListener('beforeunload', beforeUnload)
  }
}

const stepItems: Step[] = [
  {
    key: 'provider',
    name: '选择渠道',
    next: {
      disabled: disabledProviderView,
      disabledMessage: '需要选择数据渠道',
    },
  },
  {
    key: 'importData',
    name: '导入数据',
    next: {
      disabled: disabledImportDataView,
      disabledMessage: '不存在需要导入的数据',
    },
  },
  {
    key: 'migrate',
    name: '待迁移数据',
    next: {
      text: computed(() =>
        importLoading.value && importProgress.value
          ? `导入中 ${importProgress.value.done}/${importProgress.value.total}`
          : '执行导入',
      ),
      handler: handleImport,
      loading: computed(() => importLoading.value),
    },
    prev: {
      disabled: computed(() => importLoading.value),
      disabledMessage: '数据正在导入中。',
    },
  },
]

onBeforeRouteLeave((to, from, next) => {
  if (importLoading.value) {
    Dialog.warning({
      title: '数据正在导入中',
      description: '数据正在导入中，请勿关闭或刷新此页面。',
    })
    next(false)
    return
  }
  next()
})
</script>
<template>
  <VPageHeader title="评论迁移">
    <template #icon>
      <SolarTransferHorizontalBoldDuotone class=":uno: mr-2 self-center" />
    </template>
  </VPageHeader>
  <div class=":uno: m-4 flex flex-1 flex-col gap-4">
    <VTabbar v-model:active-id="activeTab" :items="tabItems" type="pills" />
    <Steps v-if="activeTab === 'import'" :items="stepItems" submitText="执行导入">
      <template #provider>
        <div>
          <MigrateProvider
            :providers="providerItems"
            @selectProvider="handleSelectProvider"
          ></MigrateProvider>
        </div>
      </template>
      <template #importData>
        <div class=":uno: flex h-full flex-col">
          <component :is="activeProvider?.importComponent" v-model:data="migrateData" />
        </div>
      </template>
      <template #migrate>
        <div class=":uno: flex h-full w-1/2 flex-col">
          <MigratePreview
            v-if="migrateData"
            :provider="activeProvider"
            :data="migrateData"
          ></MigratePreview>
        </div>
      </template>
    </Steps>
    <ExportPanel v-else />
  </div>
</template>
