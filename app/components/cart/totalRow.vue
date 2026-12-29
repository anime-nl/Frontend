<script lang="ts" setup>
defineProps<{label: string; amount: string | null}>()
</script>

<template>
  <div v-if="amount" class="flex justify-between gap-4">
    <dt>{{ label }}</dt>
    <dd class="whitespace-nowrap">{{ amount }}</dd>
  </div>
</template>
