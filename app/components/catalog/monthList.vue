<script lang="ts" setup>
const {month} = defineProps<{
  /** Release month as YYYY-MM */
  month: string
}>()

const list = useCatalogList(`preorders-${month}`, () => ({release_month: month}))
await list.loaded
</script>

<template>
  <CatalogList :list="list" />
</template>
