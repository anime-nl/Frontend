<script setup lang="ts">
import type {StoreProduct, StoreProductVariant} from '@medusajs/types'
import {formatCurrency} from '#shared/utils/currency'
import {formatReleaseDate, getPreorderReleaseDate} from '#shared/utils/preorder'
import {describeSafety} from '#shared/utils/productSafety'
import {formatFreeShippingFrom} from '#shared/utils/shipping'
import {shopSections} from '#shared/utils/shopSections'

const props = defineProps<{product: StoreProduct}>()
const product = computed(() => props.product)

const requestUrl = useRequestURL()
const {adding, addToCart} = useAddToCart()
const {t, localeProperties} = useI18n()

const images = computed(() => {
  const urls = product.value.images?.map((img) => img.url) ?? []
  if (!urls.length && product.value.thumbnail) urls.push(product.value.thumbnail)
  return urls
})

const variants = computed(() => product.value.variants ?? [])
const options = computed(() => product.value.options ?? [])
const hasOptions = computed(() => variants.value.length > 1)

const isPurchasable = (variant: StoreProductVariant) =>
  !variant.manage_inventory || (variant.inventory_quantity ?? 0) > 0 || !!variant.allow_backorder

const initialVariant = variants.value.find(isPurchasable) ?? variants.value[0]

const selectedOptions = ref<Record<string, string>>(
  Object.fromEntries((initialVariant?.options ?? []).map((o) => [o.option_id, o.value]))
)

const selectedVariant = computed<StoreProductVariant | undefined>(
  () =>
    variants.value.find((variant) => variant.options?.every((o) => selectedOptions.value[o.option_id!] === o.value)) ??
    variants.value[0]
)

const quantity = ref(1)

const price = computed(() => {
  const calculated = selectedVariant.value?.calculated_price
  if (!calculated || calculated.calculated_amount == null) return null

  const currency = calculated.currency_code!
  const original = calculated.original_amount ?? calculated.calculated_amount
  return {
    current: formatCurrency(calculated.calculated_amount, currency, localeProperties.value.language!),
    original:
      original > calculated.calculated_amount
        ? formatCurrency(original, currency, localeProperties.value.language!)
        : null
  }
})

const releaseDate = computed(() => getPreorderReleaseDate(product.value))

const stock = computed(() => {
  const variant = selectedVariant.value
  if (!variant) return {label: t('product.stock.unavailable'), purchasable: false, isBackorder: false}
  if (!variant.manage_inventory) return {label: t('product.stock.inStock'), purchasable: true, isBackorder: false}

  const available = variant.inventory_quantity ?? 0
  if (available > 0) {
    return {
      label: t('product.stock.inStockCount', {count: available}),
      purchasable: true,
      // A backorderable variant has no maximum, even while stock remains
      max: variant.allow_backorder ? undefined : available,
      isBackorder: false
    }
  }
  if (variant.allow_backorder) return {label: t('product.stock.backorder'), purchasable: true, isBackorder: true}
  return {label: t('product.stock.outOfStock'), purchasable: false, isBackorder: false}
})

const isPreorder = computed(() => releaseDate.value !== null && stock.value.purchasable)
const releaseDateLabel = computed(() =>
  releaseDate.value ? formatReleaseDate(releaseDate.value, localeProperties.value.language!) : ''
)
const isBackorder = computed(() => stock.value.isBackorder && !isPreorder.value)
const statusBackground = computed(() => {
  if (isPreorder.value || isBackorder.value) return 'bg-cloud'
  return stock.value.purchasable ? 'bg-sun' : 'bg-chip'
})

const added = ref(false)

watch(selectedVariant, () => {
  quantity.value = 1
  added.value = false
})

const details = computed(() => {
  const p = product.value
  const countryNames = new Intl.DisplayNames([localeProperties.value.language!], {type: 'region'})
  const entries: [string, string | number | null | undefined][] = [
    [t('product.details.sku'), selectedVariant.value?.sku],
    [t('product.details.type'), section.value ? t(`sections.${section.value.slug}.name`) : p.type?.value],
    [t('product.details.category'), p.categories?.map(({name}) => name).join(', ')],
    [t('product.details.material'), p.material],
    [t('product.details.origin'), p.origin_country ? countryNames.of(p.origin_country.toUpperCase()) : null],
    [t('product.details.weight'), p.weight ? `${p.weight} g` : null],
    [
      t('product.details.dimensions'),
      p.length && p.width && p.height ? `${p.length} × ${p.width} × ${p.height} mm` : null
    ]
  ]
  return entries.filter((entry): entry is [string, string | number] => entry[1] != null && entry[1] !== '')
})

const section = computed(() => shopSections.find(({type}) => type === product.value.type?.value))
const breadcrumbs = computed(() => [
  {label: t('nav.home'), to: '/'},
  ...(section.value?.inMenu
    ? [{label: t(`sections.${section.value.slug}.name`), to: `/products/${section.value.slug}`}]
    : [{label: t('search.title'), to: '/search'}]),
  {label: product.value.title}
])
const safety = computed(() => describeSafety(product.value.metadata))

const addToCartLabel = computed(() => {
  if (isPreorder.value) return t('product.preorderNow')
  return isBackorder.value ? t('product.backorderNow') : t('product.addToCart')
})

/** Puts the chosen variant in the cart and shows the way there. */
async function onAddToCart() {
  if (!selectedVariant.value || !stock.value.purchasable) return
  added.value = await addToCart(selectedVariant.value.id, quantity.value, product.value.title)
}

useSeoMeta({
  title: () => product.value.title,
  description: () => product.value.subtitle || product.value.description,
  ogImage: () => images.value[0]
})

const offerAvailability = computed(() => {
  if (!stock.value.purchasable) return 'https://schema.org/OutOfStock'
  if (isPreorder.value) return 'https://schema.org/PreOrder'
  return stock.value.isBackorder ? 'https://schema.org/BackOrder' : 'https://schema.org/InStock'
})

const productJsonLd = computed(() => {
  const calculated = selectedVariant.value?.calculated_price

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.value.title,
    description: product.value.description || product.value.subtitle || undefined,
    image: images.value,
    sku: selectedVariant.value?.sku || undefined,
    offers:
      calculated?.calculated_amount == null
        ? undefined
        : {
            '@type': 'Offer',
            price: calculated.calculated_amount,
            priceCurrency: calculated.currency_code!.toUpperCase(),
            availability: offerAvailability.value,
            availabilityStarts: isPreorder.value ? releaseDate.value : undefined,
            url: requestUrl.href
          }
  }
})

useHead({
  script: [{key: 'product-ld-json', type: 'application/ld+json', innerHTML: () => JSON.stringify(productJsonLd.value)}]
})
</script>

<template>
  <div>
    <div class="bg-azure">
      <div class="mx-auto max-w-7xl px-5 pb-30 pt-3.5">
        <UBreadcrumb :aria-label="t('common.breadcrumbs')" :items="breadcrumbs" separator-icon="i-lucide-slash" />
      </div>
    </div>

    <section class="px-5 pb-16">
      <div class="wrap flex flex-wrap items-start gap-x-12 gap-y-8">
        <ProductGallery
          :key="product.id"
          :images="images"
          :title="product.title"
          class="-mt-24 min-w-[min(100%,300px)] flex-[1.1_1_420px]"
        />

        <div class="flex min-w-[min(100%,300px)] flex-[1_1_380px] flex-col gap-5 md:pt-8">
          <ul v-if="product.tags?.length" class="flex flex-wrap gap-2">
            <li v-for="tag in product.tags" :key="tag.id">
              <NuxtLinkLocale
                :to="{path: '/search', query: {tag: tag.value}}"
                class="flex min-h-11 items-center rounded-full bg-mist px-5 font-extrabold hover:bg-cloud"
              >
                {{ tag.value }}
              </NuxtLinkLocale>
            </li>
          </ul>

          <div class="flex flex-col gap-2">
            <h1 class="text-product/[1.06] wrap-break-word">{{ product.title }}</h1>
            <p v-if="product.subtitle" class="text-[19px] text-muted">{{ product.subtitle }}</p>
          </div>

          <div class="flex flex-wrap items-center gap-x-4.5 gap-y-2.5">
            <template v-if="price">
              <span class="text-[38px]/none font-black whitespace-nowrap">{{ price.current }}</span>
              <s v-if="price.original" class="text-xl text-muted">{{ price.original }}</s>
            </template>
            <span v-else class="text-lg text-muted">{{ t('catalog.priceUnavailable') }}</span>
            <span class="rounded-full px-4 py-1.5 font-black" :class="statusBackground">
              {{ isPreorder ? t('product.stock.preorder') : stock.label }}
            </span>
          </div>

          <div v-if="isPreorder || isBackorder" class="flex flex-col gap-1 rounded-[26px] bg-butter px-5.5 py-4.5">
            <strong class="text-lg font-black">
              {{ isPreorder ? t('product.releasedOn', {date: releaseDateLabel}) : t('product.backorderAlertTitle') }}
            </strong>
            <span>{{ t(isPreorder ? 'product.preorderInfo' : 'product.backorderAlertDescription') }}</span>
          </div>

          <template v-if="hasOptions">
            <div v-for="option in options" :key="option.id" role="group" :aria-label="option.title">
              <span class="mb-2 block font-extrabold">{{ option.title }}</span>
              <div class="flex flex-wrap gap-2">
                <UButton
                  v-for="value in option.values"
                  :key="value.id"
                  size="md"
                  :label="value.value"
                  :aria-pressed="selectedOptions[option.id] === value.value"
                  :color="selectedOptions[option.id] === value.value ? 'primary' : 'neutral'"
                  :variant="selectedOptions[option.id] === value.value ? 'solid' : 'outline'"
                  @click="selectedOptions[option.id] = value.value"
                />
              </div>
            </div>
          </template>

          <div class="flex flex-wrap gap-3">
            <CartQuantityStepper
              v-model="quantity"
              class="border-3 border-ink p-1"
              :disabled="!stock.purchasable"
              :max="stock.max"
            />
            <UButton
              size="xl"
              class="flex-[1_1_200px]"
              :disabled="!stock.purchasable || !price"
              :label="addToCartLabel"
              :loading="adding"
              @click="onAddToCart"
            />
          </div>

          <div
            v-if="added"
            role="status"
            class="flex flex-wrap items-center justify-between gap-x-4.5 gap-y-1.5 rounded-[26px] border-3 border-stock px-5 py-2.5"
          >
            <span class="font-black text-stock">{{ t('product.addedToCartTitle') }}</span>
            <NuxtLinkLocale to="/cart" class="text-link">{{ t('product.toCart') }}</NuxtLinkLocale>
          </div>
          <CartFreeShippingBar v-if="added" class="border-3 border-mist" />

          <ul class="flex flex-col gap-1 text-muted">
            <li v-if="stock.purchasable && !isPreorder && !isBackorder">{{ t('product.shippingNote') }}</li>
            <li>{{ t('product.freeShippingNote', {amount: formatFreeShippingFrom(localeProperties.language!)}) }}</li>
            <li v-if="isPreorder">{{ t('product.preorderShippingNote') }}</li>
            <li>{{ t('product.returnsNote') }}</li>
            <li>{{ t('product.paymentNote') }}</li>
          </ul>
        </div>
      </div>
    </section>

    <section class="bg-mist px-5 py-16">
      <div class="wrap flex flex-wrap gap-x-12 gap-y-10">
        <div v-if="product.description || safety" class="flex min-w-[min(100%,300px)] flex-[1_1_380px] flex-col gap-8">
          <div v-if="product.description" class="flex flex-col gap-3">
            <h2 class="text-heading">{{ t('product.descriptionHeading') }}</h2>
            <p class="max-w-[36em] text-[17px] whitespace-pre-line">{{ product.description }}</p>
          </div>
          <ProductSafety v-if="safety" :safety="safety" />
        </div>

        <div v-if="details.length" class="flex min-w-[min(100%,300px)] flex-[1_1_380px] flex-col gap-3.5">
          <h2 class="text-heading">{{ t('product.detailsHeading') }}</h2>
          <dl class="overflow-hidden rounded-[22px] bg-white">
            <div
              v-for="[label, value] in details"
              :key="label"
              class="grid grid-cols-[38%_1fr] border-b-2 border-mist last:border-0"
            >
              <dt class="px-4 py-3.25 font-black">{{ label }}</dt>
              <dd class="px-4 py-3.25 wrap-anywhere">{{ value }}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <ProductRelated :key="product.id" :product-id="product.id" />
  </div>
</template>
