<script setup lang="ts">
defineProps<{
  name: string
  count?: number
  text?: string
}>()
</script>
<template>
  <li class=":uno: py-3 sm:py-4">
    <div class=":uno: flex items-center justify-between space-x-4">
      <span class=":uno: font-semibold">{{ name }}</span>
      <div class=":uno: text-sm text-gray-600">
        <template v-if="count !== undefined">共 {{ count }} 条</template>
        <template v-else>{{ text }}</template>
      </div>
    </div>
  </li>
</template>
