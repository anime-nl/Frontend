<script lang="ts" setup>
import type {NuxtError} from '#app'

const props = defineProps<{error: NuxtError}>()
const {t} = useI18n()
const localePath = useLocalePath()
const {supportEmail} = useRuntimeConfig().public

const notFound = computed(() => props.error.statusCode === 404)
const title = computed(() => t(notFound.value ? 'error.notFoundTitle' : 'error.title'))

useSeoMeta({title, robots: 'noindex'})
</script>

<template>
  <UApp>
    <div class="flex min-h-dvh flex-col">
      <SiteHeader search />
      <main id="content" class="flex-1">
        <PageNotice
          :title="title"
          :text="notFound ? t('error.notFoundText') : t('error.text', {email: supportEmail})"
          sticker="chopper"
        >
          <UButton :label="t('error.toShop')" @click="clearError({redirect: localePath('/')})" />
        </PageNotice>
      </main>
      <SiteFooter />
    </div>
  </UApp>
</template>
