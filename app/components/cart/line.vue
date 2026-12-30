<script lang="ts" setup>
import type {StoreCartLineItem} from '@medusajs/types'
import {formatReleaseDate, getPreorderReleaseDate} from '#shared/utils/preorder'

const {item} = defineProps<{
  item: StoreCartLineItem
  price: string | null
  busy: boolean
}>()
defineEmits<{quantity: [value: number]; remove: []}>()

const {t, localeProperties} = useI18n()
const releaseDate = computed(() => getPreorderReleaseDate({metadata: item.product?.metadata}))
const title = computed(() => item.product_title ?? item.title)
/** The only variant of a product is called "Default" in Medusa, which says nothing to a customer. */
const variantTitle = computed(() =>
  /^default( variant)?$/i.test(item.variant_title ?? '') ? null : item.variant_title
)
</script>

<template>
  <li class="flex items-center gap-[clamp(12px,2vw,22px)] rounded-[28px] border-3 border-mist p-3">
    <NuxtLinkLocale :to="`/product/${item.product_id}`" tabindex="-1" aria-hidden="true" class="flex-none">
      <img
        v-if="item.thumbnail"
        :src="item.thumbnail"
        alt=""
        class="aspect-square w-[clamp(84px,11vw,124px)] rounded-[18px] bg-white"
        :class="photoFit(item.product_type)"
      />
    </NuxtLinkLocale>

    <div class="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-2.5">
      <div class="flex min-w-0 flex-[1_1_110px] flex-col md:flex-[1_1_190px]">
        <NuxtLinkLocale
          :to="`/product/${item.product_id}`"
          class="line-clamp-3 text-lg/tight font-black wrap-break-word hover:text-[#0b5fa5]"
        >
          {{ title }}
        </NuxtLinkLocale>
        <span v-if="variantTitle" class="text-sm text-muted">{{ variantTitle }}</span>
        <span v-if="releaseDate" class="pt-0.5 text-sm text-preorder">
          {{ t('cart.preorderLine', {date: formatReleaseDate(releaseDate, localeProperties.language!)}) }}
        </span>
      </div>
      <button
        type="button"
        class="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-mist disabled:opacity-50 md:order-1"
        :aria-label="t('cart.removeItemAriaLabel', {title})"
        :disabled="busy"
        @click="$emit('remove')"
      >
        <UIcon name="i-lucide-trash-2" class="size-6" />
      </button>
      <CartQuantityStepper
        :model-value="item.quantity"
        class="bg-mist"
        :disabled="busy"
        @update:model-value="(value) => $emit('quantity', value)"
      />
      <span class="min-w-21 text-xl font-black whitespace-nowrap">{{ price }}</span>
    </div>
  </li>
</template>
