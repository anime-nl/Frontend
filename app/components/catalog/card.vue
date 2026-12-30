<script lang="ts" setup>
import type {CatalogProduct} from '#shared/utils/catalog'
import {formatCurrency} from '#shared/utils/currency'
import {formatReleaseMonth} from '#shared/utils/preorder'

const {product, tone = 'mist'} = defineProps<{
  product: CatalogProduct
  /** Background of the card: white on a coloured section */
  tone?: 'mist' | 'white'
}>()

const {t, localeProperties} = useI18n()
const {adding, addToCart} = useAddToCart()
const language = computed(() => localeProperties.value.language!)

const status = computed(() => {
  const {availability, stock, release_date: releaseDate} = product
  if (availability === 'preorder') {
    return t('catalog.status.preorder', {month: formatReleaseMonth(releaseDate!, language.value)})
  }
  return stock === null ? t(`catalog.status.${availability}`) : t('catalog.status.count', {count: stock})
})

const statusColors = {
  in_stock: 'text-stock',
  preorder: 'text-preorder',
  backorder: 'text-preorder',
  sold_out: 'text-soldout'
}

/**
 * @param amount A price of the product
 * @returns The price in the visitor's language
 */
const format = (amount: number) => formatCurrency(amount, product.currency_code, language.value)

const onSale = computed(() => (product.price ?? 0) < (product.original_price ?? 0))
</script>

<template>
  <article class="flex min-w-0 flex-col rounded-[26px] p-2.5" :class="tone === 'white' ? 'bg-white' : 'bg-mist'">
    <NuxtLinkLocale :to="`/product/${product.id}`" tabindex="-1" aria-hidden="true">
      <CatalogImage :product="product" class="w-full rounded-[18px]" />
    </NuxtLinkLocale>

    <div class="flex flex-1 flex-col gap-0.5 px-1 pb-1.5 pt-3 sm:px-2">
      <span v-if="product.series" class="truncate text-sm text-muted">{{ product.series }}</span>
      <NuxtLinkLocale
        :to="`/product/${product.id}`"
        :title="product.title"
        class="line-clamp-3 text-[17px]/tight font-black wrap-break-word hover:text-[#0b5fa5]"
      >
        {{ product.title }}
      </NuxtLinkLocale>
      <span class="pt-1 text-sm" :class="statusColors[product.availability]">{{ status }}</span>

      <div class="mt-auto flex min-h-14.5 flex-wrap items-end justify-between gap-1 pt-2.5">
        <span v-if="product.price === null" class="self-center text-sm text-muted">
          {{ t('catalog.priceUnavailable') }}
        </span>
        <span v-else class="flex min-w-0 flex-col self-center">
          <s v-if="onSale" class="text-sm text-muted">
            <span class="sr-only">{{ t('catalog.regularPrice', {price: format(product.original_price!)}) }}</span>
            <span aria-hidden="true">{{ format(product.original_price!) }}</span>
          </s>
          <span class="text-price/tight font-black whitespace-nowrap">{{ format(product.price) }}</span>
        </span>
        <UButton
          v-if="product.variant_id && product.price !== null"
          color="secondary"
          icon="i-lucide-plus"
          class="ml-auto size-11 min-h-0 flex-none p-0 sm:size-12"
          :ui="{leadingIcon: 'size-7 [&_*]:stroke-[3.5]'}"
          :aria-label="t('catalog.addToCart', {title: product.title})"
          :loading="adding"
          @click="addToCart(product.variant_id, 1, product.title)"
        />
      </div>
    </div>
  </article>
</template>
