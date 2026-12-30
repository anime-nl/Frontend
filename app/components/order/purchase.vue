<script setup lang="ts">
import type {OrderInPurchase} from '#shared/utils/shippingPlan'

const {orderId, purchase, waiting} = defineProps<{
  orderId: string
  /** The orders that were paid together, this one included */
  purchase: OrderInPurchase[]
  /** Whether the order still has to leave. After that, or when it was cancelled, the expected date no longer matters */
  waiting: boolean
}>()

const {t} = useI18n()
const {nameOf, whenOf} = useShipmentTexts()

const shipment = computed(() => purchase.find(({id}) => id === orderId)?.shipment)
const others = computed(() => purchase.filter(({id, shipment: other}) => id !== orderId && other))
</script>

<template>
  <div
    v-if="shipment && (shipment.count > 1 || shipment.ships_on || shipment.waits_for_stock)"
    class="flex flex-col gap-3 text-[17px]"
  >
    <p v-if="shipment.count > 1 || waiting">
      <strong v-if="shipment.count > 1" class="block text-xl">{{ nameOf(shipment.number, shipment.count) }}</strong>
      <template v-if="waiting">
        <strong>{{ whenOf(shipment) }}.</strong>
        {{ shipment.combined ? t('order.combined') : '' }}
      </template>
    </p>
    <template v-if="others.length">
      <p>{{ t('order.paidTogether') }}</p>
      <ul class="flex flex-col gap-2">
        <li v-for="order in others" :key="order.id">
          <NuxtLinkLocale
            :to="{path: `/orders/${order.id}`, query: order.token ? {token: order.token} : {}}"
            class="text-link"
          >
            {{ nameOf(order.shipment!.number, order.shipment!.count) }},
            {{ t('order.title', {number: order.display_id}) }}
          </NuxtLinkLocale>
          <span v-if="order.status === 'canceled'" class="block text-muted">
            {{ t('account.orderStatus.canceled') }}
          </span>
          <span v-else-if="order.shipped" class="block text-muted">{{ t('order.timeline.shipped') }}</span>
          <span v-else-if="order.shipment!.ships_on || order.shipment!.waits_for_stock" class="block text-muted">
            {{ whenOf(order.shipment!) }}
          </span>
        </li>
      </ul>
    </template>
  </div>
</template>
