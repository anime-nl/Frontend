<script lang="ts" setup>
import type {PreorderMonths} from '#shared/utils/catalog'
import {formatReleaseMonth} from '#shared/utils/preorder'

/** One row on a desktop screen; the rest of the month is one click away. */
const PRODUCTS_PER_MONTH = 4

const {t, localeProperties} = useI18n()
const route = useRoute()
const setQuery = useQueryFilters()

useSeoMeta({title: t('preorders.title'), description: t('preorders.description')})

const {matureQuery} = useMatureChoice()
const {data, error, refresh} = await useFetch<PreorderMonths>('/api/catalog/preorders', {
  key: 'preorders',
  query: computed(() => ({limit: PRODUCTS_PER_MONTH, ...matureQuery.value}))
})
const months = computed(() => data.value?.months ?? [])
const selected = computed(() => months.value.find(({month}) => month === firstValue(route.query.month))?.month)

/**
 * @param month A month as YYYY-MM
 * @returns The month written out in the visitor's language
 */
const monthName = (month: string) => formatReleaseMonth(month, localeProperties.value.language!)
</script>

<template>
  <div>
    <PageBand :title="t('preorders.title')" :subtitle="t('preorders.description')" sticker="luffy" />

    <div class="px-5 py-16">
      <div class="wrap flex flex-col gap-10">
        <div v-if="error" role="alert" class="flex flex-col items-center gap-3.5 py-10 text-center text-lg">
          <p>{{ t('catalog.loadError') }}</p>
          <UButton :label="t('catalog.retry')" @click="refresh()" />
        </div>
        <p v-else-if="!months.length" class="py-10 text-center text-[19px]">{{ t('preorders.empty') }}</p>

        <template v-else>
          <div role="group" :aria-label="t('preorders.monthsLabel')" class="flex flex-wrap gap-2.5">
            <button
              v-for="month in ['', ...months.map((entry) => entry.month)]"
              :key="month"
              type="button"
              :aria-pressed="month === (selected ?? '')"
              class="min-h-12 cursor-pointer rounded-full bg-mist px-5 text-[17px] font-extrabold hover:bg-cloud aria-pressed:bg-sun"
              @click="setQuery({month})"
            >
              <span class="inline-block first-letter:uppercase">{{
                month ? monthName(month) : t('preorders.allMonths')
              }}</span>
            </button>
          </div>

          <CatalogMatureNotice :hidden="data?.hidden_mature ?? 0" />

          <section v-if="selected" class="flex flex-col gap-3">
            <h2 class="text-heading first-letter:uppercase">{{ monthName(selected) }}</h2>
            <CatalogMonthList :key="selected" :month="selected" />
          </section>

          <template v-else>
            <section v-for="{month, count, products} in months" :key="month" class="flex flex-col gap-5">
              <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-1.5">
                <h2 class="text-heading first-letter:uppercase">{{ monthName(month) }}</h2>
                <NuxtLinkLocale
                  v-if="count > products.length"
                  :to="{path: '/preorders', query: {month}}"
                  class="text-link"
                >
                  {{ t('preorders.showMonth', {count, month: monthName(month)}) }}
                </NuxtLinkLocale>
              </div>
              <div class="product-grid">
                <CatalogCard v-for="product in products" :key="product.id" :product="product" />
              </div>
            </section>
          </template>
        </template>
      </div>
    </div>
  </div>
</template>
