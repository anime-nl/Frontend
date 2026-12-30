<script setup lang="ts">
import type {StoreOrder} from '@medusajs/types'
import {formatCurrency} from '#shared/utils/currency'
import type {OrderInPurchase} from '#shared/utils/shippingPlan'

// useFetch dedupes by key, so this call (not useCustomer's own) is the one that actually fires
// and must carry the cookie-forwarding hook.
const requestEvent = useRequestEvent()
await useFetch('/api/account/me', {
  key: 'current-customer',
  onResponse: ({response}) => forwardSetCookie(requestEvent, response)
})
const customer = useCustomer()
const auth = useAuth()
const {t, localeProperties} = useI18n()

const {data: ordersData} = await useOrders(!!customer.customer.value)
const orders = computed(() => ordersData.value?.orders ?? [])
const {nameOf} = useShipmentTexts()

/**
 * @param order One of the customer's orders
 * @returns Which shipment of a purchase it is, or null for an order that was paid by itself
 */
function shipmentName({metadata}: StoreOrder) {
  const shipment = metadata?.shipment as OrderInPurchase['shipment'] | undefined
  return shipment && shipment.count > 1 ? nameOf(shipment.number, shipment.count) : null
}

useSeoMeta({title: t('account.accountHeading'), robots: 'noindex'})

const STATUS_BACKGROUNDS: Record<string, string> = {completed: 'bg-butter', canceled: 'bg-chip', archived: 'bg-chip'}

/** Signs the customer out and shows the page as a guest. */
async function logout() {
  await auth.logout()
  await customer.refresh()
}
</script>

<template>
  <PageNotice
    v-if="!customer.customer.value"
    :title="t('account.accountHeading')"
    :text="t('account.signInPrompt')"
    sticker="rin"
  >
    <UButton to="/account/login" :label="t('account.signInTitle')" />
  </PageNotice>

  <div v-else>
    <PageBand :title="t('account.accountHeading')" :subtitle="customer.customer.value.email" sticker="rin" />

    <div class="wrap flex flex-wrap items-start gap-10 px-5 py-18">
      <section class="flex min-w-[min(100%,300px)] flex-[999_1_560px] flex-col gap-4">
        <h2 class="text-heading">{{ t('account.orderHistory') }}</h2>
        <p v-if="!orders.length" class="text-lg">{{ t('account.noOrders') }}</p>
        <table v-else class="data-table">
          <thead>
            <tr>
              <th scope="col">{{ t('account.order') }}</th>
              <th scope="col">{{ t('account.status') }}</th>
              <th scope="col" class="amount">{{ t('account.total') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="order in orders" :key="order.id">
              <th scope="row">
                <NuxtLinkLocale :to="`/orders/${order.id}`" class="text-link text-lg">
                  #{{ order.display_id ?? order.id }}
                </NuxtLinkLocale>
                <span class="block text-sm font-bold text-muted">
                  {{
                    new Date(order.created_at).toLocaleDateString(localeProperties.language!, {
                      dateStyle: 'long',
                      timeZone: 'Europe/Amsterdam'
                    })
                  }}
                </span>
                <span v-if="shipmentName(order)" class="block text-sm font-bold">{{ shipmentName(order) }}</span>
              </th>
              <td>
                <span
                  class="inline-block rounded-full px-3.5 py-1 text-[15px] font-black"
                  :class="STATUS_BACKGROUNDS[order.status] ?? 'bg-cloud'"
                >
                  {{ t(`account.orderStatus.${order.status}`) }}
                </span>
              </td>
              <td class="amount">{{ formatCurrency(order.total, order.currency_code, localeProperties.language!) }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <div class="flex min-w-[min(100%,280px)] flex-[1_1_280px] flex-col gap-4.5">
        <section class="panel flex flex-col gap-3.5">
          <h2 class="text-2xl">{{ t('account.questionTitle') }}</h2>
          <p class="text-[17px]">{{ t('account.questionText') }}</p>
          <UButton to="/support" :label="t('account.toSupport')" />
        </section>
        <UButton color="neutral" variant="outline" :label="t('account.logOut')" @click="logout" />
      </div>
    </div>
  </div>
</template>
