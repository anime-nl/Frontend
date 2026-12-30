<script lang="ts" setup>
import type {AccordionItem} from '@nuxt/ui'
import {formatFreeShippingFrom} from '#shared/utils/shipping'
import {supportTopics, TRUSTPILOT_URL} from '#shared/utils/support'

const {t, localeProperties} = useI18n()

useSeoMeta({
  title: t('support.breadcrumb'),
  description: t('support.overview.description')
})

const {supportEmail} = useRuntimeConfig().public

const faq = computed<AccordionItem[]>(() =>
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => ({
    label: t(`support.faq.${n}.question`),
    content: t(`support.faq.${n}.answer`, {amount: formatFreeShippingFrom(localeProperties.value.language!)})
  }))
)
</script>

<template>
  <div>
    <PageBand :title="t('support.breadcrumb')" :subtitle="t('support.overview.subtitle')" sticker="chopper" />

    <div class="px-5 pb-16 pt-18">
      <div class="mx-auto flex max-w-260 flex-col gap-14">
        <section class="flex flex-col gap-5">
          <h2 class="text-heading">{{ t('support.overview.topicsHeading') }}</h2>
          <div class="grid grid-cols-[repeat(auto-fit,minmax(min(380px,100%),1fr))] gap-4">
            <NuxtLinkLocale
              v-for="topic in supportTopics"
              :key="topic.slug"
              :to="`/support/${topic.slug}`"
              class="group flex items-start gap-4.5 rounded-[32px] bg-butter p-6 first:bg-cloud last:bg-cloud"
            >
              <UIcon :name="topic.icon" class="size-11 flex-none" />
              <span class="flex min-w-0 flex-col gap-1">
                <span class="font-display text-2xl/[1.1] group-hover:underline">
                  {{ t(`support.topics.${topic.slug}.title`) }}
                </span>
                <span class="text-[17px]">{{ t(`support.topics.${topic.slug}.description`) }}</span>
              </span>
            </NuxtLinkLocale>
          </div>
        </section>

        <section class="flex flex-col gap-5">
          <h2 class="text-heading">{{ t('support.overview.faqHeading') }}</h2>
          <UAccordion :items="faq" type="multiple" :default-value="['0']" trailing-icon="i-lucide-plus" />
        </section>
      </div>
    </div>

    <section class="bg-sun px-5 py-11">
      <div class="mx-auto flex max-w-260 flex-wrap items-center justify-between gap-x-10 gap-y-5">
        <div class="flex flex-[1_1_340px] flex-col gap-1.5">
          <h2 class="text-heading">{{ t('support.overview.stillNeedHelp') }}</h2>
          <p class="text-[17px]">{{ t('support.overview.includeOrderNumber') }}</p>
        </div>
        <div class="flex flex-wrap gap-3">
          <UButton :to="`mailto:${supportEmail}`" :label="t('support.overview.emailUs')" />
          <UButton :to="TRUSTPILOT_URL" target="_blank" label="Trustpilot" color="neutral" variant="outline" />
        </div>
      </div>
    </section>
  </div>
</template>
