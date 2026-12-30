<script lang="ts" setup>
const {shippingChosen} = defineProps<{
  /** Whether a shipping method has been chosen, so its price can be shown */
  shippingChosen: boolean
}>()
const {t} = useI18n()
const cart = useCart()

const shipping = computed(() => {
  if (shippingChosen) return cart.cart.value?.shipping_total ? cart.shippingTotal.value : t('checkout.free')
  return t(cart.isShippingFree.value ? 'checkout.free' : 'checkout.shippingNextStep')
})
</script>

<template>
  <section :aria-label="t('checkout.orderHeading')" class="panel flex flex-col gap-4">
    <h2 class="text-heading">{{ t('checkout.orderHeading') }}</h2>
    <CartFreeShippingBar />
    <ul class="flex flex-col gap-3">
      <li v-for="item in cart.items.value" :key="item.id" class="flex items-center gap-3">
        <img
          v-if="item.thumbnail"
          :src="item.thumbnail"
          alt=""
          class="size-15 flex-none rounded-[14px] bg-white"
          :class="photoFit(item.product_type)"
        />
        <span class="line-clamp-3 min-w-0 flex-1 leading-tight font-extrabold wrap-break-word">
          {{ item.quantity }} × {{ item.product_title ?? item.title }}
        </span>
        <span class="font-black whitespace-nowrap">{{ cart.format(item.unit_price * item.quantity) }}</span>
      </li>
    </ul>
    <dl class="flex flex-col gap-1.5 border-t-3 border-white pt-3.5">
      <CartTotalRow :label="t('cart.discount')" :amount="cart.discountTotal.value && `-${cart.discountTotal.value}`" />
      <CartTotalRow :label="t('checkout.subtotal')" :amount="cart.subtotalInclTax.value" />
      <CartTotalRow :label="t('checkout.shipping')" :amount="shipping" />
      <CartTotalRow class="text-muted" :label="t('checkout.includedVat')" :amount="cart.totalTax.value" />
    </dl>
    <dl class="text-2xl font-black">
      <CartTotalRow
        :label="t('checkout.total')"
        :amount="shippingChosen ? cart.total.value : cart.subtotalInclTax.value"
      />
    </dl>
    <CartPreorderShippingNote />
  </section>
</template>
