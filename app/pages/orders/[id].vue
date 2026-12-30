<script setup lang="ts">
import type {StoreOrder} from '@medusajs/types'
import type {OrderInPurchase} from '#shared/utils/shippingPlan'
import {getOrderShipments, type OrderFulfillment} from '#shared/utils/orderShipments'

const route = useRoute()
const {t, localeProperties} = useI18n()

const requestEvent = useRequestEvent()
const {data} = await useFetch<{order: StoreOrder; purchase?: OrderInPurchase[]}>(`/api/orders/${route.params.id}`, {
  query: {token: route.query.token},
  // The order only exists for the customer who owns it; a shared cache key would leak it between visitors.
  key: `order-${route.params.id}-${route.query.token ?? ''}`,
  onResponse: ({response}) => forwardSetCookie(requestEvent, response)
})

const order = computed(() => data.value?.order)
const purchase = computed(() => data.value?.purchase ?? [])
const language = computed(() => localeProperties.value.language!)
const shipments = computed(() => getOrderShipments(order.value?.fulfillments as OrderFulfillment[] | undefined))

/**
 * @param value A date from Medusa
 * @returns The date written out in the visitor's language, e.g. "27 december 2026"
 */
const formatDate = (value: string | Date) =>
  new Date(value).toLocaleDateString(language.value, {dateStyle: 'long', timeZone: 'Europe/Amsterdam'})

const isCanceled = computed(() => order.value?.status === 'canceled')
const shippingMethod = computed(() => order.value?.shipping_methods?.map(({name}) => name).join(', '))

useSeoMeta({
  title: () => (order.value ? t('order.title', {number: order.value.display_id}) : t('order.notFoundTitle')),
  robots: 'noindex'
})
</script>

<template>
  <PageNotice v-if="!order" :title="t('order.notFoundTitle')" :text="t('order.notFoundBody')" sticker="chopper">
    <UButton to="/account/login" :label="t('nav.logIn')" />
  </PageNotice>

  <div v-else>
    <PageBand
      :title="t('order.title', {number: order.display_id})"
      :subtitle="t('order.placedOn', {date: formatDate(order.created_at)})"
      :parents="[{label: t('nav.account'), to: '/account'}]"
    />

    <div class="px-5 pb-18 pt-12">
      <div class="wrap flex flex-col gap-12">
        <section class="panel flex flex-col gap-6">
          <h2 class="text-heading">{{ t('order.timelineHeading') }}</h2>
          <p v-if="isCanceled" class="text-xl font-black">{{ t('order.canceled') }}</p>
          <OrderTimeline v-else :payment-status="order.payment_status" :fulfillment-status="order.fulfillment_status" />
          <OrderPurchase :order-id="order.id" :purchase="purchase" :waiting="!shipments.length && !isCanceled" />
        </section>

        <div class="flex flex-wrap items-start gap-10">
          <section class="flex min-w-[min(100%,300px)] flex-[999_1_560px] flex-col gap-4">
            <h2 class="text-heading">{{ t('order.itemsHeading') }}</h2>
            <OrderItems :order="order" />
          </section>

          <div class="flex min-w-[min(100%,300px)] flex-[1_1_300px] flex-col gap-7 text-[17px]">
            <section v-if="shipments.length" class="flex flex-col items-start gap-1.5">
              <h2 class="text-2xl">{{ t('order.shipments') }}</h2>
              <template v-for="(shipment, index) in shipments" :key="index">
                <p>
                  {{ t('order.shippedWith', {date: formatDate(shipment.shippedAt), method: shippingMethod}) }}
                </p>
                <template v-for="{number, url} in shipment.tracking" :key="number">
                  <a v-if="url" :href="url" target="_blank" rel="noopener" class="text-link wrap-anywhere">
                    {{ t('order.trackPackage', {number}) }}
                  </a>
                  <p v-else class="wrap-anywhere">{{ t('order.trackPackage', {number}) }}</p>
                </template>
              </template>
            </section>
            <section v-else-if="shippingMethod" class="flex flex-col gap-1.5">
              <h2 class="text-2xl">{{ t('order.shippingMethod') }}</h2>
              <p>{{ shippingMethod }}</p>
            </section>

            <section v-if="order.shipping_address" class="flex flex-col gap-1.5">
              <h2 class="text-2xl">{{ t('order.shippingAddress') }}</h2>
              <address class="wrap-anywhere not-italic">
                {{ order.shipping_address.first_name }} {{ order.shipping_address.last_name }}<br />
                {{ order.shipping_address.address_1 }}<br />
                {{ order.shipping_address.postal_code }} {{ order.shipping_address.city }}
              </address>
            </section>

            <section class="flex flex-col items-start gap-1.5">
              <h2 class="text-2xl">{{ t('order.problemTitle') }}</h2>
              <p>{{ t('order.problemText') }}</p>
              <NuxtLinkLocale :to="{path: '/support/returns', query: {order: order.display_id}}" class="text-link">{{
                t('order.startReturn')
              }}</NuxtLinkLocale>
            </section>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
