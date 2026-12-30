<script lang="ts" setup>
const {t} = useI18n()
const cart = useCart()
const {from: freeShippingFrom} = useFreeShipping()
const {nameOf} = useShipmentTexts()

/** One bar per shipment, because shipping is free per shipment. */
const bars = computed(() =>
  cart.shipmentTotals.value.map((itemTotal, index, all) => {
    const remaining = Math.max(0, freeShippingFrom.value - itemTotal)
    return {
      name: all.length > 1 ? nameOf(index + 1, all.length) : null,
      message: remaining
        ? t('cart.freeShippingRemaining', {amount: cart.format(remaining)})
        : t(all.length > 1 ? 'cart.freeShippingShipment' : 'cart.freeShippingReached'),
      value: Math.min(itemTotal, freeShippingFrom.value),
      width: `${Math.min(100, (itemTotal / freeShippingFrom.value) * 100)}%`
    }
  })
)
</script>

<template>
  <div v-if="cart.cart.value" class="flex flex-col gap-4.5 rounded-[22px] bg-white p-4">
    <div v-for="(bar, index) in bars" :key="index" class="flex flex-col gap-2.5">
      <p class="flex items-center gap-2.5 text-lg/tight font-black">
        <UIcon name="i-lucide-truck" class="size-6 flex-none" />
        <span>
          <span v-if="bar.name" class="block text-sm font-bold text-muted">{{ bar.name }}</span>
          {{ bar.message }}
        </span>
      </p>
      <div
        role="progressbar"
        :aria-label="bar.name ? `${bar.name}: ${bar.message}` : bar.message"
        aria-valuemin="0"
        :aria-valuemax="freeShippingFrom"
        :aria-valuenow="bar.value"
        class="h-5 overflow-hidden rounded-full border-3 border-ink bg-white"
      >
        <div class="h-full bg-sun transition-[width] motion-reduce:transition-none" :style="{width: bar.width}" />
      </div>
    </div>
  </div>
</template>
