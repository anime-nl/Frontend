<script lang="ts" setup>
import {supportTopics} from '#shared/utils/support'

const {t, locale, locales} = useI18n()
const switchLocalePath = useSwitchLocalePath()
const {supportEmail} = useRuntimeConfig().public
</script>

<template>
  <footer class="bg-azure px-5 pb-10 pt-12">
    <div class="wrap flex flex-wrap items-center justify-between gap-x-12 gap-y-6 font-extrabold">
      <NuxtLinkLocale to="/" :aria-label="t('common.homeAriaLabel')">
        <img src="/logo.webp" alt="" width="420" height="354" class="h-auto w-32.5" loading="lazy" />
      </NuxtLinkLocale>

      <nav :aria-label="t('footer.label')" class="flex flex-wrap gap-x-6.5 gap-y-1">
        <NuxtLinkLocale
          v-for="topic in supportTopics"
          :key="topic.slug"
          :to="`/support/${topic.slug}`"
          class="py-2.5 hover:text-white"
        >
          {{ t(`footer.${topic.slug}`) }}
        </NuxtLinkLocale>
        <a :href="`mailto:${supportEmail}`" class="py-2.5 hover:text-white">{{ supportEmail }}</a>
      </nav>

      <nav :aria-label="t('nav.languages')" class="flex gap-4.5">
        <NuxtLink
          v-for="option in locales"
          :key="option.code"
          :to="switchLocalePath(option.code)"
          :lang="option.code"
          :aria-current="option.code === locale ? 'true' : undefined"
          class="py-2.5 decoration-3 underline-offset-5 hover:text-white aria-[current=true]:underline"
        >
          {{ option.name }}
        </NuxtLink>
      </nav>
    </div>
  </footer>
</template>
