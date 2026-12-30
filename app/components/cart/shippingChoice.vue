<script lang="ts" setup>
import {formatReleaseDate} from '#shared/utils/preorder'
import {formatFreeShippingFrom} from '#shared/utils/shipping'
import {SHIPS_LATER, SHIPS_NOW, type ShippingChoice, type ShippingMode} from '#shared/utils/shippingPlan'

const emit = defineEmits<{
  /** The shipments changed, so shipping methods and prices have to be loaded again */
  changed: []
}>()

/** Whether a choice is being saved. Until then the shipments on the page are those of the choice before */
const saving = defineModel<boolean>('saving', {default: false})

const {t, localeProperties} = useI18n()
const toast = useToast()
const cart = useCart()
const {nameOf, whenOf} = useShipmentTexts()

const plan = cart.shippingPlan
const selectedMode = ref<ShippingMode>()
/** What the visitor chose last, until it is sent to the server */
let unsentChoice: ShippingChoice | undefined
/** Tells screen readers what a choice did, because the shipments change elsewhere on the page */
const savedMessage = ref('')

watch(
  plan,
  (current) => {
    if (!unsentChoice) selectedMode.value = current?.mode
  },
  {immediate: true}
)

/** The choice only matters when the items become available at different moments. */
const isNeeded = computed(() => (plan.value?.moments.length ?? 0) > 1)

/**
 * Picks the text for a moment, because two of them have no date.
 * @param moment `now`, a release date or `later`
 * @param texts The translation keys for right away, for a date (with `{date}`) and for once it is in stock
 * @returns The translated text
 */
function textAt(moment: string, texts: {now: string; date: string; later: string}) {
  if (moment === SHIPS_NOW) return t(texts.now)
  if (moment === SHIPS_LATER) return t(texts.later)
  return t(texts.date, {date: formatReleaseDate(moment, localeProperties.value.language!)})
}

/**
 * @param moment `now`, a release date or `later`
 * @returns The name of the shipment at that moment, e.g. "Zending van 31 januari 2027"
 */
const shipmentAt = (moment: string) =>
  textAt(moment, {
    now: 'shipments.shipsWithNow',
    date: 'shipments.shipsWithDate',
    later: 'shipments.shipsWithLater'
  })

/**
 * @param moment The moment an item becomes available
 * @returns Its availability, e.g. "Op voorraad"
 */
const availabilityAt = (moment: string) =>
  textAt(moment, {now: 'shipments.inStock', date: 'shipments.released', later: 'shipments.backorder'})

const options = computed(() => {
  const {mode, moments} = plan.value!
  const all: {mode: ShippingMode; title: string; text: string}[] = [
    {
      mode: 'together',
      title: t('shipments.together.title'),
      text: textAt(moments.at(-1)!, {
        now: 'shipments.together.textLater',
        date: 'shipments.together.text',
        later: 'shipments.together.textLater'
      })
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

/** @returns The shipment each item is in now */
const currentMoments = () =>
  Object.fromEntries(plan.value!.shipments.flatMap(({id, items}) => items.map((item) => [item.id, id])))

/**
 * Saves a choice, and tells the visitor when that fails. The arrow keys choose every option they pass, so only the last
 * choice that was made during saving is saved after it.
 * @param choice The choice. Items that are left out of `ships_with` ship as soon as they can
 */
async function choose(choice: ShippingChoice) {
  unsentChoice = choice
  if (saving.value) return

  saving.value = true
  savedMessage.value = ''
  try {
    while (unsentChoice) {
      const next: ShippingChoice = unsentChoice
      unsentChoice = undefined
      await cart.chooseShipping(next)
    }
    savedMessage.value = t('shipments.saved', plan.value?.shipments.length ?? 1)
    emit('changed')
  } catch {
    unsentChoice = undefined
    selectedMode.value = plan.value?.mode
    toast.add({title: t('shipments.error'), color: 'error', icon: 'i-lucide-circle-alert'})
  } finally {
    saving.value = false
  }
}

const section = useTemplateRef('section')

/**
 * Moves an item to another shipment. Its select is then drawn again in that shipment, so it gets the focus back.
 * @param itemId The item
 * @param moment The shipment it goes with
 */
async function moveItem(itemId: string, moment: string) {
  await choose({mode: 'custom', ships_with: {...currentMoments(), [itemId]: moment}})
  await nextTick()
  section.value?.querySelector<HTMLElement>(`[data-item="${itemId}"]`)?.focus()
}
</script>

<template>
  <section
    v-if="isNeeded"
    ref="section"
    aria-labelledby="shipping-choice-heading"
    class="flex flex-col gap-5 rounded-[28px] border-3 border-mist p-[clamp(16px,2.5vw,26px)]"
  >
    <div class="flex flex-col gap-1.5">
      <h2 id="shipping-choice-heading" class="text-2xl">{{ t('shipments.heading') }}</h2>
      <p class="text-[17px]">{{ t('shipments.intro') }}</p>
    </div>

    <fieldset class="flex flex-col gap-3" aria-labelledby="shipping-choice-heading">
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
          @change="choose({mode: option.mode, ships_with: {}})"
        />
        <span>
          <span class="block text-lg/tight font-black">{{ option.title }}</span>
          <span class="text-[15px] text-muted">{{ option.text }}</span>
        </span>
      </label>
    </fieldset>

    <p role="status" class="sr-only">{{ savedMessage }}</p>

    <ol class="flex flex-col gap-3" :aria-busy="saving">
      <li
        v-for="shipment in shipments"
        :key="shipment.id"
        class="flex flex-col gap-3 rounded-[22px] bg-mist px-5 py-4"
        :class="{'opacity-60': saving}"
      >
        <div class="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3 class="text-xl">{{ shipment.name }}</h3>
          <span class="font-extrabold">{{ whenOf(shipment) }}</span>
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
                {{ availabilityAt(line.available_from) }}
              </span>
            </span>
            <USelect
              v-if="plan!.mode === 'custom' && line.can_ship.length > 1"
              :model-value="shipment.id"
              :items="line.can_ship.map((moment) => ({label: shipmentAt(moment), value: moment}))"
              :disabled="saving"
              :data-item="line.id"
              :aria-label="t('shipments.shipsWithLabel', {title: line.title})"
              class="w-72 max-w-full"
              :ui="{value: 'text-left whitespace-normal'}"
              @update:model-value="(moment) => moveItem(line.id, moment)"
            />
          </li>
        </ul>
      </li>
    </ol>
  </section>
</template>
