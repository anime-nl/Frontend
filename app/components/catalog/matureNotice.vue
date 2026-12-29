<script lang="ts" setup>
defineProps<{
  /** How many mature figures the list below leaves out */
  hidden: number
}>()
const {t} = useI18n()
const {shown, rejected, show, hide} = useMatureChoice()
</script>

<template>
  <section
    v-if="hidden > 0 && !shown && !rejected"
    :aria-label="t('mature.label')"
    class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3.5 rounded-[26px] bg-butter px-5.5 py-4"
  >
    <div class="max-w-180 flex-[1_1_260px]">
      <h2 class="mb-1 font-sans text-[19px]/tight font-black">{{ t('mature.heading') }}</h2>
      <p class="text-[17px]">{{ t('mature.question') }}</p>
    </div>
    <div class="flex flex-wrap gap-2.5">
      <UButton :label="t('mature.show')" @click="show" />
      <UButton :label="t('mature.keepHidden')" color="neutral" variant="outline" @click="hide" />
    </div>
  </section>
</template>
