<script setup lang="ts">
import {FREE_SHIPPING_FROM} from '#shared/utils/shipping'

const {t} = useI18n()
const toast = useToast()

useSeoMeta({title: t('cart.title'), robots: 'noindex'})

// Awaited here because a Suspense boundary only waits for this component's own setup. It also carries the
// cookie-forwarding hook, in case nothing before it requested the cart: only the first call for a key counts.
const requestEvent = useRequestEvent()
await useFetch('/api/cart', {key: 'cart', onResponse: ({response}) => forwardSetCookie(requestEvent, response)})
const cart = useCart()

const untilFreeShipping = computed(() => FREE_SHIPPING_FROM - (cart.cart.value?.item_total ?? 0))

const updating = ref<string | null>(null)

/**
 * Changes one line of the cart, and tells the visitor when Medusa does not accept it, for example without enough stock.
 * @param itemId The line that changes
 * @param change The change to make
 */
async function changeLine(itemId: string, change: () => Promise<void>) {
  updating.value = itemId
  try {
    await change()
  } catch {
    toast.add({title: t('cart.updateError'), color: 'error', icon: 'i-lucide-circle-alert'})
  } finally {
    updating.value = null
  }
}
</script>

<template>
  <div>
    <PageBand :title="t('cart.title')" />

    <div class="px-5 pb-18 pt-10">
      <div v-if="cart.items.value.length" class="wrap flex flex-wrap items-start gap-x-10 gap-y-8">
        <ul class="flex min-w-[min(100%,300px)] flex-[999_1_560px] flex-col gap-3.5">
          <CartLine
            v-for="item in cart.items.value"
            :key="item.id"
            :item="item"
            :price="cart.format(item.unit_price * item.quantity)"
            :busy="updating === item.id"
            @quantity="(quantity) => changeLine(item.id, () => cart.updateItem(item.id, quantity))"
            @remove="changeLine(item.id, () => cart.removeItem(item.id))"
          />
        </ul>

        <section
          :aria-label="t('cart.summary')"
          class="panel flex min-w-[min(100%,300px)] flex-[1_1_330px] flex-col gap-4"
        >
          <h2 class="text-heading">{{ t('cart.summary') }}</h2>
          <dl class="flex flex-col gap-1.5 text-muted">
            <CartTotalRow :label="t('cart.priceExclVat')" :amount="cart.subtotal.value" />
            <CartTotalRow :label="t('cart.vat')" :amount="cart.taxTotal.value" />
            <CartTotalRow
              :label="t('cart.discount')"
              :amount="cart.discountTotal.value && `-${cart.discountTotal.value}`"
            />
          </dl>
          <CartPromoCode />
          <dl class="text-2xl font-black">
            <CartTotalRow :label="t('cart.total')" :amount="cart.subtotalInclTax.value" />
          </dl>
          <p class="font-extrabold">
            {{
              untilFreeShipping > 0
                ? t('cart.freeShippingRemaining', {amount: cart.format(untilFreeShipping)})
                : t('cart.freeShippingReached')
            }}
          </p>
          <p v-if="untilFreeShipping > 0" class="text-muted">{{ t('cart.shippingLater') }}</p>
          <UButton to="/checkout" size="xl" :label="t('cart.checkoutButton')" />
          <NuxtLinkLocale to="/" class="text-link self-center">{{ t('cart.continueShopping') }}</NuxtLinkLocale>
        </section>
      </div>

      <div v-else class="wrap flex flex-col items-center gap-4.5 pb-12 pt-6 text-center">
        <img src="/stickers/chopper.webp" alt="" class="h-auto w-57.5" />
        <h2 class="text-heading">{{ t('cart.emptyTitle') }}</h2>
        <p class="text-lg">{{ t('cart.emptyMessage') }}</p>
        <UButton to="/" :label="t('cart.continueShopping')" />
      </div>
    </div>
  </div>
</template>
