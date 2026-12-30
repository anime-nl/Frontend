<script lang="ts" setup>
import {formatReleaseDate} from '#shared/utils/preorder'
import {formatFreeShippingFrom} from '#shared/utils/shipping'
import {SHIPS_NOW, type ShippingMode} from '#shared/utils/shippingPlan'

const emit = defineEmits<{
  /** The shipments changed, so shipping methods and prices have to be loaded again */
  changed: []
}>()

const {t, localeProperties} = useI18n()
const toast = useToast()
const cart = useCart()
const {nameOf, whenOf} = useShipmentTexts()

const plan = cart.shippingPlan
const saving = ref(false)
const selectedMode = ref<ShippingMode>()
watch(plan, (current) => (selectedMode.value = current?.mode), {immediate: true})

/** The choice only matters when the items become available at different moments. */
const isNeeded = computed(() => (plan.value?.moments.length ?? 0) > 1)

/**
 * @param moment `now` or a release date
 * @returns The moment as the visitor reads it, e.g. "31 januari 2027"
 */
const momentText = (moment: string) =>
  moment === SHIPS_NOW ? t('shipments.now') : formatReleaseDate(moment, localeProperties.value.language!)

/**
 * @param moment `now` or a release date
 * @returns The name of the shipment at that moment, e.g. "Zending van 31 januari 2027"
 */
const shipmentAt = (moment: string) =>
  moment === SHIPS_NOW ? t('shipments.shipsWithNow') : t('shipments.shipsWithDate', {date: momentText(moment)})

const options = computed(() => {
  const {mode, moments} = plan.value!
  const all: {mode: ShippingMode; title: string; text: string}[] = [
    {
      mode: 'together',
      title: t('shipments.together.title'),
      text: t('shipments.together.text', {date: momentText(moments.at(-1)!)})
    },
    {
      mode: 'split',
      title: t('shipments.split.title'),
      text: t('shipments.split.text', {
        count: moments.length,
        amount: formatFreeShippingFrom(localeProperties.value.language!)
      })
    },
    {mode: 'custom', title: t('shipments.custom.title'), text: t('shipments.custom.text')}
  ]
  // With two items, "together" and "split" already cover everything
  return all.filter((option) => option.mode !== 'custom' || cart.items.value.length > 2 || mode === 'custom')
})

const shipments = computed(() =>
  plan.value!.shipments.map((shipment, index, all) => ({
    ...shipment,
    name: all.length > 1 ? nameOf(index + 1, all.length) : t('shipments.single'),
    lines: shipment.items.flatMap((planned) => {
      const item = cart.items.value.find(({id}) => id === planned.id)
      return item ? [{...planned, item, title: item.product_title ?? item.title}] : []
    })
  }))
)

/** @returns The shipment each item is in now, which is where choosing per item starts */
const currentMoments = () =>
  Object.fromEntries(plan.value!.shipments.flatMap(({id, items}) => items.map((item) => [item.id, id])))

/**
 * Saves a choice, and tells the visitor when that fails.
 * @param mode The chosen mode
 * @param moved For `custom`: the item that moves to another shipment
 */
async function choose(mode: ShippingMode, moved: Record<string, string> = {}) {
  saving.value = true
  try {
    await cart.chooseShipping({mode, ships_with: mode === 'custom' ? {...currentMoments(), ...moved} : {}})
    emit('changed')
  } catch {
    selectedMode.value = plan.value?.mode
    toast.add({title: t('shipments.error'), color: 'error', icon: 'i-lucide-circle-alert'})
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section
    v-if="isNeeded"
    aria-labelledby="shipping-choice-heading"
    class="flex flex-col gap-5 rounded-[28px] border-3 border-mist p-[clamp(16px,2.5vw,26px)]"
  >
    <div class="flex flex-col gap-1.5">
      <h2 id="shipping-choice-heading" class="text-2xl">{{ t('shipments.heading') }}</h2>
      <p class="text-[17px]">{{ t('shipments.intro') }}</p>
    </div>

    <fieldset :disabled="saving" class="flex flex-col gap-3" aria-labelledby="shipping-choice-heading">
      <label
        v-for="option in options"
        :key="option.mode"
        class="flex cursor-pointer items-center gap-4 rounded-[22px] border-4 border-mist px-5 py-3.5 has-checked:border-ink"
      >
        <input
          v-model="selectedMode"
          type="radio"
          name="shipping-mode"
          :value="option.mode"
          class="size-6.5 flex-none accent-ink"
          @change="choose(option.mode)"
        />
        <span>
          <span class="block text-lg/tight font-black">{{ option.title }}</span>
          <span class="text-[15px] text-muted">{{ option.text }}</span>
        </span>
      </label>
    </fieldset>

    <ol class="flex flex-col gap-3" :aria-busy="saving">
      <li
        v-for="shipment in shipments"
        :key="shipment.id"
        class="flex flex-col gap-3 rounded-[22px] bg-mist px-5 py-4"
        :class="{'opacity-60': saving}"
      >
        <div class="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3 class="text-xl">{{ shipment.name }}</h3>
          <span class="font-extrabold">{{ whenOf(shipment.ships_on) }}</span>
        </div>
        <ul class="flex flex-col gap-2.5">
          <li v-for="line in shipment.lines" :key="line.id" class="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <img
              v-if="line.item.thumbnail"
              :src="line.item.thumbnail"
              alt=""
              class="size-12 flex-none rounded-xl bg-white"
              :class="photoFit(line.item.product_type)"
            />
            <span class="min-w-0 flex-[1_1_180px]">
              <span class="block leading-tight font-extrabold wrap-break-word">
                {{ line.item.quantity }} × {{ line.title }}
              </span>
              <span class="text-[15px] text-muted">
                {{
                  line.available_from === SHIPS_NOW
                    ? t('shipments.inStock')
                    : t('shipments.released', {date: momentText(line.available_from)})
                }}
              </span>
            </span>
            <USelect
              v-if="plan!.mode === 'custom' && line.can_ship.length > 1"
              :model-value="shipment.id"
              :items="line.can_ship.map((moment) => ({label: shipmentAt(moment), value: moment}))"
              :disabled="saving"
              :aria-label="t('shipments.shipsWithLabel', {title: line.title})"
              class="w-72 max-w-full"
              :ui="{value: 'text-left whitespace-normal'}"
              @update:model-value="(moment) => choose('custom', {[line.id]: moment})"
            />
          </li>
        </ul>
      </li>
    </ol>
  </section>
</template>
