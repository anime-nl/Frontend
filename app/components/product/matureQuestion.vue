<script lang="ts" setup>
const {t} = useI18n()
const {show} = useMatureChoice()

useSeoMeta({title: t('mature.hiddenTitle'), robots: 'noindex'})
</script>

<template>
  <PageNotice
    :title="t('mature.productHeading')"
    :text="t('mature.productQuestion')"
    sticker="tanjiro-cat"
    tone="butter"
  >
    <UButton :label="t('mature.show')" @click="show" />
    <UButton :label="t('mature.back')" to="/" color="neutral" variant="outline" />
  </PageNotice>
</template>
