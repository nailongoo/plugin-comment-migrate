<script setup lang="ts">
import MigratePreviewItem from '@/components/MigratePreviewItem.vue'
import type { MigrateData, Provider } from '@/types'
import { computed } from 'vue'

const props = defineProps<{
  data: MigrateData
  provider?: Provider
}>()

const items = computed(() => {
  const comments = props.data.comments ?? []
  const topLevel = comments.filter((item) => item.kind === 'Comment')
  const replies = comments.filter((item) => item.kind !== 'Comment')
  const pending = comments.filter((item) => !item.spec.approved)
  return [
    { name: '数据来源', count: undefined, text: props.provider?.name ?? '-' },
    { name: '评论', count: topLevel.length },
    { name: '回复', count: replies.length },
    { name: '其中待审核', count: pending.length },
  ]
})
</script>
<template>
  <div>
    <ul class=":uno: divide-y divide-gray-100">
      <MigratePreviewItem
        v-for="item in items"
        :key="item.name"
        :name="item.name"
        :count="item.count"
        :text="item.text"
      ></MigratePreviewItem>
    </ul>
    <p class=":uno: mt-3 text-sm text-gray-500">
      执行导入后，评论会先创建、回复随后创建；与注册用户邮箱相同的评论会自动关联到该用户。
      重复导入同一文件会产生重复评论，请勿重复执行。
    </p>
  </div>
</template>
