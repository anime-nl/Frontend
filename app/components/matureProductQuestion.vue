<script lang="ts" setup>
const {t} = useI18n()
const {show} = useMatureChoice()

useSeoMeta({title: t('mature.hiddenTitle'), robots: 'noindex'})
</script>

<template>
  <UContainer class="flex flex-col items-center gap-6 py-24 text-center">
    <UIcon name="i-lucide-eye-off" class="text-6xl text-secondary" />
    <h1 class="text-3xl font-extrabold">{{ t('mature.productHeading') }}</h1>
    <p>{{ t('mature.productQuestion') }}</p>
    <div class="flex flex-wrap justify-center gap-2">
      <UButton :label="t('mature.show')" size="xl" @click="show" />
      <UButton :label="t('mature.back')" :to="useLocalePath()('/')" color="neutral" size="xl" variant="outline" />
    </div>
  </UContainer>
</template>
