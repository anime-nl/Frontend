<script setup lang="ts">
type CompleteResponse =
  | {status: 'completed'; orders: {id: string; display_id: number; token?: string}[]}
  | {status: 'pending' | 'failed' | 'refunded'}

/** Mollie can take a while to report a payment as paid, so the page keeps asking for about a minute. */
const POLL_INTERVAL_MS = 3000
const MAX_POLLS = 20

const {t, localeProperties} = useI18n()
const localePath = useLocalePath()

useSeoMeta({title: t('checkout.title'), robots: 'noindex'})

// useFetch (not a plain $fetch) is required here: only useFetch forwards the browser's cookies to
// this internal API call during server-side rendering, which /api/checkout/complete needs to read
// the cart_id cookie. A plain $fetch would always see no cookie on the first, server-rendered paint.
const requestEvent = useRequestEvent()
const {data, error} = await useFetch<CompleteResponse>('/api/checkout/complete', {
  method: 'POST',
  onResponse: ({response}) => forwardSetCookie(requestEvent, response)
})

const polled = ref<CompleteResponse | null>(null)
const cartGone = ref(false)
const timedOut = ref(false)

// The complete route (and the Mollie provider behind it) cannot always tell "still processing" apart
// from "genuinely failed" — see docs/known-issues.md. Only a confident 'failed' response from the API
// is shown as failed; every other error defaults to 'pending' rather than risk telling a customer
// their successful payment failed. A 400 means there was no cart_id cookie at all (a stale bookmark,
// or a reload after the cart was already cleared on a completed order) - nothing to report either way.
const status = computed<CompleteResponse['status'] | 'idle'>(() => {
  if (cartGone.value) return 'idle'
  const latest = polled.value ?? data.value
  if (latest) return latest.status
  if (error.value?.statusCode === 400) return 'idle'
  return 'pending'
})
/** One order per shipment, the first one to ship first. */
const orders = computed(() => {
  const latest = polled.value ?? data.value
  return latest?.status === 'completed' ? latest.orders : []
})
const orderNumbers = computed(() =>
  new Intl.ListFormat(localeProperties.value.language!).format(orders.value.map(({display_id}) => `#${display_id}`))
)

const nuxtApp = useNuxtApp()
const cart = useCart()
const customer = useCustomer()

/**
 * Clears the cart in the UI and, when the order has a signed link, moves on to the page of the first order. That one
 * links to the others.
 * Without a token (no ORDER_LINK_SECRET configured) the confirmation stays on this page.
 */
async function onCompleted() {
  await cart.refresh()
  const [first] = orders.value
  if (first?.token) {
    const target = localePath({path: `/orders/${first.id}`, query: {token: first.token}})
    // After an await the Nuxt context is gone during server-side rendering, and navigateTo needs it (error E1001).
    await nuxtApp.runWithContext(() => navigateTo(target, {replace: true}))
  }
}

let pollTimer: ReturnType<typeof setTimeout> | undefined
let unmounted = false

/**
 * Asks for the order again every few seconds until the payment is paid or failed, or the attempts run out.
 * A 400 means the cart cookie is gone, so the order was already completed elsewhere (another tab or Mollie's webhook).
 */
async function pollUntilSettled() {
  for (let attempt = 0; attempt < MAX_POLLS; attempt++) {
    await new Promise((resolve) => (pollTimer = setTimeout(resolve, POLL_INTERVAL_MS)))
    if (unmounted) return

    try {
      polled.value = await $fetch<CompleteResponse>('/api/checkout/complete', {method: 'POST'})
    } catch (pollError) {
      if ((pollError as {statusCode?: number}).statusCode === 400) {
        cartGone.value = true
        return
      }
    }

    if (status.value === 'completed') return onCompleted()
    if (status.value === 'failed' || status.value === 'refunded') return
  }
  timedOut.value = true
}

if (status.value === 'completed') {
  await onCompleted()
}

onMounted(() => {
  if (status.value === 'pending') pollUntilSettled()
})

onBeforeUnmount(() => {
  unmounted = true
  clearTimeout(pollTimer)
})
</script>

<template>
  <PageNotice
    v-if="status === 'completed'"
    :title="t('checkout.return.completedTitle')"
    :text="t('checkout.return.orderPlaced', {numbers: orderNumbers}, orders.length)"
    sticker="miku"
    tone="cloud"
  >
    <UButton v-if="customer.customer.value" to="/account" :label="t('checkout.return.viewOrders')" />
    <UButton v-else to="/" :label="t('cart.continueShopping')" />
  </PageNotice>

  <PageNotice
    v-else-if="status === 'pending'"
    :title="t('checkout.return.pendingTitle')"
    :text="t(timedOut ? 'checkout.return.pendingTimeoutBody' : 'checkout.return.pendingBody')"
    sticker="tanjiro-cat"
    tone="butter"
  >
    <UButton to="/" :label="t('cart.continueShopping')" />
  </PageNotice>

  <PageNotice
    v-else-if="status === 'failed'"
    :title="t('checkout.return.failedTitle')"
    :text="t('checkout.return.failedBody')"
    sticker="asuka"
    tone="butter"
  >
    <UButton to="/cart" :label="t('checkout.return.backToCart')" />
  </PageNotice>

  <PageNotice
    v-else-if="status === 'refunded'"
    :title="t('checkout.return.refundedTitle')"
    :text="t('checkout.return.refundedBody')"
    sticker="asuka"
    tone="butter"
  >
    <UButton to="/cart" :label="t('checkout.return.backToCart')" />
  </PageNotice>

  <PageNotice v-else :title="t('checkout.return.idleTitle')" :text="t('checkout.return.idleBody')" sticker="chopper">
    <UButton to="/" :label="t('cart.continueShopping')" />
  </PageNotice>
</template>
