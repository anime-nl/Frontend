<script setup lang="ts">
import {getOrderTimeline} from '#shared/utils/orderTimeline'

const {paymentStatus = undefined, fulfillmentStatus = undefined} = defineProps<{
  paymentStatus?: string
  fulfillmentStatus?: string
}>()

const {t} = useI18n()
const steps = computed(() => getOrderTimeline({payment_status: paymentStatus, fulfillment_status: fulfillmentStatus}))
const looks = {
  done: {icon: 'i-lucide-check', circle: 'bg-sun', text: 'font-black'},
  current: {icon: 'i-lucide-clock', circle: 'bg-ink text-sun', text: 'font-black'},
  upcoming: {icon: null, circle: 'border-3 border-dashed border-muted-ink bg-white', text: 'text-muted'}
}
</script>

<template>
  <ol class="flex flex-col gap-3.5 sm:flex-row">
    <li
      v-for="step in steps"
      :key="step.key"
      :data-state="step.state"
      :aria-current="step.state === 'current' ? 'step' : undefined"
      class="flex items-center gap-3.5 text-lg sm:flex-1 sm:flex-col sm:gap-2.5 sm:text-center"
      :class="looks[step.state].text"
    >
      <span class="grid size-11 flex-none place-items-center rounded-full sm:size-15" :class="looks[step.state].circle">
        <UIcon v-if="looks[step.state].icon" :name="looks[step.state].icon!" class="size-7 [&_*]:stroke-3" />
      </span>
      {{ t(`order.timeline.${step.key}`) }}
    </li>
  </ol>
</template>
