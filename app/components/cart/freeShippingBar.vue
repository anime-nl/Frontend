<script lang="ts" setup>
import {FREE_SHIPPING_FROM} from '#shared/utils/shipping'

const {t} = useI18n()
const cart = useCart()

const orderValue = computed(() => cart.cart.value?.item_total ?? 0)
const message = computed(() =>
  cart.untilFreeShipping.value > 0
    ? t('cart.freeShippingRemaining', {amount: cart.format(cart.untilFreeShipping.value)})
    : t('cart.freeShippingReached')
)
const width = computed(() => `${Math.min(100, (orderValue.value / FREE_SHIPPING_FROM) * 100)}%`)
</script>

<template>
  <div v-if="cart.cart.value" class="flex flex-col gap-2.5 rounded-[22px] bg-white p-4">
    <p class="flex items-center gap-2.5 text-lg/tight font-black">
      <UIcon name="i-lucide-truck" class="size-6 flex-none" />
      {{ message }}
    </p>
    <div
      role="progressbar"
      :aria-label="message"
      aria-valuemin="0"
      :aria-valuemax="FREE_SHIPPING_FROM"
      :aria-valuenow="Math.min(orderValue, FREE_SHIPPING_FROM)"
      class="h-5 overflow-hidden rounded-full border-3 border-ink bg-white"
    >
      <div class="h-full bg-sun transition-[width] motion-reduce:transition-none" :style="{width}" />
    </div>
  </div>
</template>
