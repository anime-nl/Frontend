<script setup lang="ts">
import type {StoreOrder} from '@medusajs/types'
import {formatCurrency} from '#shared/utils/currency'

const {order} = defineProps<{order: StoreOrder}>()
const {t, localeProperties} = useI18n()

/**
 * @param amount Amount in the order's currency
 * @returns The formatted price, e.g. "€ 12,50"
 */
const price = (amount: number) => formatCurrency(amount, order.currency_code, localeProperties.value.language!)

// Prices on the site include VAT, so the rows use Medusa's totals with VAT and add up to the order total
const totals = computed(() => [
  {label: t('order.subtotal'), amount: price(order.original_item_total)},
  ...(order.discount_total ? [{label: t('order.discount'), amount: `-${price(order.discount_total)}`}] : []),
  {label: t('order.shipping'), amount: order.shipping_total ? price(order.shipping_total) : t('checkout.free')}
])
</script>

<template>
  <table class="data-table">
    <thead>
      <tr>
        <th scope="col">{{ t('order.item') }}</th>
        <th scope="col" class="amount">{{ t('order.quantity') }}</th>
        <th scope="col" class="amount">{{ t('order.amount') }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="item in order.items" :key="item.id">
        <th scope="row" class="font-black">
          <span class="flex items-center gap-3.5">
            <img
              v-if="item.thumbnail"
              :src="item.thumbnail"
              alt=""
              class="size-18 flex-none rounded-2xl bg-white max-sm:hidden"
              :class="photoFit(item.product_type)"
            />
            <span class="leading-tight wrap-anywhere">{{ item.product_title ?? item.title }}</span>
          </span>
        </th>
        <td class="amount">{{ item.quantity }}</td>
        <td class="amount">{{ price(item.original_total) }}</td>
      </tr>
    </tbody>
    <tfoot>
      <tr v-for="row in totals" :key="row.label">
        <th scope="row" colspan="2">{{ row.label }}</th>
        <td class="amount">{{ row.amount }}</td>
      </tr>
      <tr class="text-xl font-black">
        <th scope="row" colspan="2">{{ t('order.total') }}</th>
        <td class="amount">{{ price(order.total) }}</td>
      </tr>
    </tfoot>
  </table>
</template>
