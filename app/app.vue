<script lang="ts" setup>
const {
  public: {gaEnabled}
} = useRuntimeConfig()
const route = useRoute()

const i18nHead = useLocaleHead()
useHead(() => ({
  htmlAttrs: {lang: i18nHead.value.htmlAttrs?.lang},
  link: [...(i18nHead.value.link || [])],
  meta: [...(i18nHead.value.meta || [])]
}))
</script>

<template>
  <UApp>
    <div class="flex min-h-dvh flex-col">
      <SiteHeader :search="route.meta.headerSearch !== false" />
      <main id="content" tabindex="-1" class="flex-1 outline-none">
        <NuxtPage />
      </main>
      <SiteFooter />
    </div>
    <CookieConsentBanner :ga-enabled="gaEnabled" />
  </UApp>
</template>
