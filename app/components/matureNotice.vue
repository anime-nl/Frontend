<script lang="ts" setup>
defineProps<{
  /** How many mature figures the list below leaves out */
  hidden: number
}>()
const {t} = useI18n()
const {choice, show, hide} = useMatureChoice()
</script>

<template>
  <section
    v-if="hidden > 0 && !choice"
    :aria-label="t('mature.label')"
    class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-200/20 p-4"
  >
    <p>{{ t('mature.question') }}</p>
    <div class="flex flex-wrap gap-2">
      <UButton :label="t('mature.show')" @click="show" />
      <UButton :label="t('mature.keepHidden')" color="neutral" variant="outline" @click="hide" />
    </div>
  </section>
</template>
