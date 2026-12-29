<script lang="ts" setup>
import type {RelatedProducts} from '#shared/utils/catalog'

const {productId} = defineProps<{productId: string}>()
const {t} = useI18n()

const {matureQuery} = useMatureChoice()
const {data} = await useFetch<RelatedProducts>(`/api/catalog/related/${productId}`, {
  key: `related-${productId}`,
  query: matureQuery
})
const series = computed(() => data.value?.series)
</script>

<template>
  <section v-if="data?.products.length" class="px-5 pb-18 pt-16">
    <div class="wrap flex flex-col gap-6">
      <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-1.5">
        <h2 class="text-heading">
          {{ series ? t('product.moreOfSeries', {series}) : t('product.moreLikeThis') }}
        </h2>
        <NuxtLinkLocale v-if="series" :to="{path: '/search', query: {tag: series}}" class="text-link">
          {{ t('product.allOfSeries', {series}) }}
        </NuxtLinkLocale>
      </div>
      <div class="product-grid">
        <CatalogCard v-for="product in data.products" :key="product.id" :product="product" />
      </div>
    </div>
  </section>
</template>
