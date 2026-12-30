<script lang="ts" setup>
defineProps<{
  title: string
  subtitle?: string
  /** The pages above this one; the page itself is added at the end */
  parents?: {label: string; to: string}[]
  /** Name of a file in public/stickers, without extension */
  sticker?: string
  /** For long titles, which would break in the middle of a word on a phone */
  compact?: boolean
}>()
const {t} = useI18n()
</script>

<template>
  <div class="bg-azure">
    <section class="mx-auto flex max-w-7xl items-end justify-between gap-[clamp(10px,2.6vw,32px)] px-5 pt-3.5">
      <div class="flex min-w-0 flex-1 flex-col gap-2.5 pb-9">
        <UBreadcrumb
          :aria-label="t('common.breadcrumbs')"
          :items="[...(parents ?? [{label: t('nav.home'), to: '/'}]), {label: title}]"
          separator-icon="i-lucide-slash"
        />
        <h1 class="wrap-break-word" :class="compact ? 'text-title-compact/[1.06]' : 'text-title/[1.06]'">
          {{ title }}
        </h1>
        <p v-if="subtitle" class="max-w-[34em] text-[clamp(16px,1.5vw,19px)]">{{ subtitle }}</p>
        <slot />
      </div>
      <img
        v-if="sticker"
        :src="`/stickers/${sticker}.webp`"
        alt=""
        class="sticker-shadow relative -mb-10 h-[clamp(104px,17vw,210px)] w-[clamp(104px,19vw,230px)] flex-none rotate-4 object-contain object-bottom"
      />
    </section>
  </div>
</template>
