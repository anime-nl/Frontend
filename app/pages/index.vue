<script lang="ts" setup>
import type {CatalogPage, CatalogProduct, PreorderMonths, Series} from '#shared/utils/catalog'
import {formatCurrency} from '#shared/utils/currency'
import {formatReleaseMonth} from '#shared/utils/preorder'
import {TRUSTPILOT_URL} from '#shared/utils/support'

const SERIES_COUNT = 12

const {t, localeProperties} = useI18n()
const language = computed(() => localeProperties.value.language!)
const {formatted: freeShippingFrom} = useFreeShipping()

useSeoMeta({title: t('home.title'), description: t('home.description')})

const {matureQuery} = useMatureChoice()
const [{data: stock}, {data: preorders}, {data: series}] = await Promise.all([
  useFetch<CatalogPage>('/api/catalog/products', {
    key: 'home-stock',
    query: computed(() => ({availability: 'in_stock', sort: 'newest', limit: 8, ...matureQuery.value}))
  }),
  useFetch<PreorderMonths>('/api/catalog/preorders', {
    key: 'home-preorders',
    query: computed(() => ({months: 4, limit: 3, ...matureQuery.value}))
  }),
  useFetch<{series: Series[]}>('/api/catalog/series', {key: 'series', query: matureQuery})
])

const tiles = [
  {slug: 'figures', sticker: 'miku', background: 'bg-cloud'},
  {slug: 'plush', sticker: 'len', background: 'bg-butter'},
  {slug: 'tcg', sticker: 'booster-box', background: 'bg-cloud'},
  {slug: 'keychains', sticker: 'miku-keychain', background: 'bg-butter'},
  {slug: 'misc', sticker: 'chopper', background: 'bg-cloud'}
]

const services = ['shipping', 'returns', 'payment'] as const

/**
 * @param product A product with a price
 * @returns The price in the visitor's language
 */
const price = (product: CatalogProduct) =>
  product.price === null ? '' : formatCurrency(product.price, product.currency_code, language.value)
</script>

<template>
  <div>
    <div class="bg-azure">
      <section class="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-3 px-5 pt-5">
        <div class="flex min-w-0 flex-[1_1_380px] flex-col gap-5.5 pb-10">
          <h1 class="text-hero/[1.04] text-balance wrap-break-word">{{ t('home.heroTitle') }}</h1>
          <p class="max-w-[30em] text-[19px]">{{ t('home.heroText') }}</p>
          <div class="flex flex-wrap gap-2.5">
            <UButton class="max-sm:px-6" to="#in-stock" external :label="t('home.inStock')" />
            <UButton
              class="max-sm:px-6"
              to="/preorders"
              :label="t('nav.preorders')"
              color="neutral"
              variant="outline"
            />
          </div>
          <p class="flex items-center gap-3 text-xl/tight font-black">
            <span class="grid size-12 flex-none place-items-center rounded-full bg-sun">
              <UIcon name="i-lucide-truck" class="size-7" />
            </span>
            {{ t('home.freeShipping', {amount: freeShippingFrom}) }}
          </p>
        </div>
        <PageHeroStickers class="-mb-8.5 min-w-0 flex-[1.35_1_440px] max-md:flex-[1_1_100%]" />
      </section>
    </div>

    <section v-if="series?.series.length" class="px-5 pt-18">
      <div class="wrap flex flex-col gap-4.5">
        <h2 class="text-[32px]">{{ t('home.chooseSeries') }}</h2>
        <ul class="flex flex-wrap gap-2.5 text-[17px]">
          <li v-for="{name} in series.series.slice(0, SERIES_COUNT)" :key="name">
            <NuxtLinkLocale
              :to="{path: '/search', query: {tag: name}}"
              class="flex min-h-12 items-center rounded-full bg-mist px-5 font-extrabold hover:bg-cloud"
            >
              {{ name }}
            </NuxtLinkLocale>
          </li>
          <li>
            <NuxtLinkLocale
              to="/search"
              class="flex min-h-12 items-center rounded-full bg-ink px-5.5 font-black text-white hover:text-sun"
            >
              {{ t('home.moreSeries') }}
            </NuxtLinkLocale>
          </li>
        </ul>
      </div>
    </section>

    <section class="px-5 pb-18 pt-22" :aria-label="t('home.categories')">
      <div class="wrap grid grid-cols-2 gap-x-[clamp(10px,1.6vw,20px)] gap-y-16 sm:grid-cols-3 lg:grid-cols-5">
        <NuxtLinkLocale
          v-for="tile in tiles"
          :key="tile.slug"
          :to="`/products/${tile.slug}`"
          class="group relative flex min-h-62.5 flex-col lg:min-h-74 justify-end gap-0.5 rounded-[32px] px-[clamp(12px,1.7vw,22px)] py-4.5 max-sm:last:col-span-full"
          :class="tile.background"
        >
          <img
            :src="`/stickers/${tile.sticker}.webp`"
            alt=""
            class="peel absolute -top-11 left-1/2 h-53.5 w-auto max-w-[84%] -translate-x-1/2 object-contain"
          />
          <span class="font-display text-[clamp(17px,2vw,26px)] font-normal">{{
            t(`sections.${tile.slug}.name`)
          }}</span>
          <span class="leading-tight">{{ t(`sections.${tile.slug}.tile`) }}</span>
        </NuxtLinkLocale>
      </div>
    </section>

    <section v-if="stock?.products.length" id="in-stock" class="scroll-mt-4 bg-mist px-5 py-16">
      <div class="wrap flex flex-col gap-6.5">
        <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-2.5">
          <h2 class="text-[clamp(30px,4vw,38px)]">{{ t('home.inStock') }}</h2>
          <NuxtLinkLocale :to="{path: '/search', query: {in_stock: 'true'}}" class="text-link">
            {{ t('home.allInStock') }}
          </NuxtLinkLocale>
        </div>
        <div class="product-grid">
          <CatalogCard v-for="product in stock.products" :key="product.id" :product="product" tone="white" />
        </div>
      </div>
    </section>

    <section v-if="preorders?.months.length" class="bg-ink px-5 pb-18 pt-16 text-white">
      <div class="wrap flex flex-col gap-7">
        <div class="flex flex-wrap items-end justify-between gap-x-8 gap-y-4.5">
          <div class="flex min-w-0 flex-[1_1_300px] flex-col gap-2">
            <h2 class="text-[clamp(30px,4vw,38px)]">{{ t('home.preordersHeading') }}</h2>
            <p class="max-w-[38em] text-lg text-faint">{{ t('preorders.description') }}</p>
          </div>
          <UButton to="/preorders" color="secondary" :label="t('home.allPreorders')" />
        </div>

        <div class="grid grid-cols-[repeat(auto-fit,minmax(min(250px,100%),1fr))] gap-5">
          <section
            v-for="{month, products} in preorders.months"
            :key="month"
            class="flex min-w-0 flex-col gap-3.5 rounded-[28px] bg-deep p-4.5"
          >
            <h3 class="text-2xl text-sun first-letter:uppercase">{{ formatReleaseMonth(month, language) }}</h3>
            <NuxtLinkLocale
              v-for="product in products"
              :key="product.id"
              :to="`/product/${product.id}`"
              class="flex items-center gap-3 hover:text-sun"
            >
              <CatalogImage :product="product" class="size-19 flex-none rounded-2xl" />
              <span class="flex min-w-0 flex-col">
                <span class="line-clamp-2 leading-tight font-black wrap-break-word">{{ product.title }}</span>
                <span class="truncate text-sm text-faint">{{ product.series }}</span>
                <span class="font-black">{{ price(product) }}</span>
              </span>
            </NuxtLinkLocale>
          </section>
        </div>
      </div>
    </section>

    <section class="bg-sun px-5 py-11">
      <ul class="wrap grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-x-8 gap-y-6">
        <li v-for="service in services" :key="service" class="flex flex-col gap-0.5">
          <strong class="font-display text-[22px]/[1.15] font-normal">{{ t(`home.service.${service}.title`) }}</strong>
          <span>{{ t(`home.service.${service}.text`, {amount: freeShippingFrom}) }}</span>
        </li>
        <li>
          <a :href="TRUSTPILOT_URL" target="_blank" rel="noopener" class="group flex flex-col gap-0.5">
            <strong class="font-display text-[22px]/[1.15] font-normal">{{ t('home.service.reviews.title') }}</strong>
            <span class="underline underline-offset-4 group-hover:decoration-3">{{
              t('home.service.reviews.text')
            }}</span>
          </a>
        </li>
      </ul>
    </section>
  </div>
</template>
