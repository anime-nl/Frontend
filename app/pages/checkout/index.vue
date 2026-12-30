<script setup lang="ts">
import {checkoutCountries, splitStreetAndHouseNumber, validateAddressRequest} from '#shared/utils/checkout'
import type {AddressRequest} from '#shared/utils/checkout'
import type {ShipmentOptions} from '#shared/utils/shippingPlan'

const {t} = useI18n()
const localePath = useLocalePath()

useSeoMeta({title: t('checkout.title'), robots: 'noindex'})

// Blocking so the redirect guard below and the address prefill see real data on first render, not
// the transient empty state before useCart's/useCustomer's own fetch resolves. No onResponse here:
// Navbar renders before this page and already calls useCart()/useCustomer(), whose own useFetch
// carries the cookie-forwarding hook - this page's call is the dedup'd second one, not the one
// Nuxt actually sends over the wire.
await useFetch('/api/cart', {key: 'cart'})
const cart = useCart()

if (!cart.items.value.length) {
  await navigateTo(localePath('/cart'))
}

await useFetch('/api/account/me', {key: 'current-customer'})
const customer = useCustomer()
const checkout = useCheckout()

const STEPS = ['address', 'shipping', 'review'] as const
const step = ref<(typeof STEPS)[number]>('address')
const stepNumber = computed(() => STEPS.indexOf(step.value))
const {supportEmail} = useRuntimeConfig().public

const address = reactive<AddressRequest>({
  email: customer.customer.value?.email ?? '',
  firstName: customer.customer.value?.first_name ?? '',
  lastName: customer.customer.value?.last_name ?? '',
  street: '',
  houseNumber: '',
  postalCode: '',
  city: '',
  country: 'NL'
})

/**
 * Adapts validateAddressRequest's codes to UForm's expected {name, message} shape.
 * @param input Current form state
 * @returns Translated field errors for UForm to display
 */
function validateAddress(input: AddressRequest) {
  return validateAddressRequest(input).map((error) => ({
    name: error.name,
    message: t(`validation.${error.code}`, error.params ?? {})
  }))
}

const countryItems = computed(() =>
  checkoutCountries.map((country) => ({label: t(`common.countries.${country.code}`), value: country.code as string}))
)

/**
 * Dutch browser autofill profiles store the full "Street 12A"-style address as one value and drop
 * it into whichever field is recognized as the street line. Splits it out on the field's native
 * `change` event (blur, or autofill), not on every keystroke - splitting on every input would
 * trample a house number the customer is still in the middle of typing into the street field
 * themselves. Only runs when houseNumber is still empty, so it never overwrites a number the
 * customer already entered.
 */
function onStreetChange() {
  if (address.houseNumber) return
  const split = splitStreetAndHouseNumber(address.street)
  if (split.houseNumber) {
    address.street = split.street
    address.houseNumber = split.houseNumber
  }
}

const {nameOf, whenOf} = useShipmentTexts()
const shippingOptions = ref<ShipmentOptions[]>([])
/** The chosen shipping option by shipment id. */
const selectedOptionIds = ref<Record<string, string>>({})

const plannedShipments = computed(() => cart.shippingPlan.value?.shipments ?? [])
const shipments = computed(() =>
  plannedShipments.value.map((shipment, index, all) => ({
    ...shipment,
    name: all.length > 1 ? nameOf(index + 1, all.length) : null,
    options: shippingOptions.value.find(({id}) => id === shipment.id)?.options ?? []
  }))
)
const hasEveryMethod = computed(
  () => shipments.value.length > 0 && shipments.value.every(({id}) => selectedOptionIds.value[id])
)

const savingChoice = ref(false)
const loadingOptions = ref(false)
const optionsFailed = ref(false)
/** Whether the shipments or their options are about to change, so nothing can be chosen yet. */
const isUpdatingShipping = computed(() => savingChoice.value || loadingOptions.value)

/** Loads the shipping options of every shipment, and selects the method that was chosen before or else the cheapest. */
async function loadShippingOptions() {
  shippingOptions.value = await checkout.fetchShippingOptions()
  selectedOptionIds.value = Object.fromEntries(
    shippingOptions.value.flatMap(({id, options}) => {
      const chosenBefore =
        selectedOptionIds.value[id] ??
        plannedShipments.value.find((shipment) => shipment.id === id)?.shipping_method?.shipping_option_id
      const selected = options.find((option) => option.id === chosenBefore) ?? options[0]
      return selected ? [[id, selected.id]] : []
    })
  )
}

/** Loads the options again on the shipping step, for example after the visitor divided the items differently. */
async function updateShippingOptions() {
  loadingOptions.value = true
  shippingError.value = ''
  try {
    await loadShippingOptions()
    optionsFailed.value = false
  } catch {
    optionsFailed.value = true
  } finally {
    loadingOptions.value = false
  }
}

/** Loads the shipments and their options again. */
async function reloadShipping() {
  await cart.refresh()
  await updateShippingOptions()
}

const submittingAddress = ref(false)
const addressError = ref('')

/** Saves the address and moves on to the shipping methods that are possible for it. */
async function onAddressSubmit() {
  submittingAddress.value = true
  addressError.value = ''

  try {
    await checkout.submitAddress(address)
    await cart.refresh()
    await loadShippingOptions()
    optionsFailed.value = false
    step.value = 'shipping'
  } catch {
    addressError.value = t('checkout.addressError')
  } finally {
    submittingAddress.value = false
  }
}

const submittingShipping = ref(false)
const shippingError = ref('')

/**
 * Whether the server refused because the cart, its shipments or its total changed since the visitor saw them, for
 * example in another tab or because an item sold out.
 * @param error What the request failed with
 */
const isOutdated = (error: unknown) => [400, 409].includes((error as {statusCode?: number}).statusCode ?? 0)

/** Shows the cart as it is now and lets the visitor choose the shipping again. */
async function showChanges() {
  await reloadShipping()
  step.value = 'shipping'
  if (!optionsFailed.value) shippingError.value = t('checkout.changedError')
}

/** Saves the shipping methods and moves on to the review. */
async function onShippingContinue() {
  submittingShipping.value = true
  shippingError.value = ''

  try {
    await checkout.selectShippingMethods(selectedOptionIds.value)
    await cart.refresh()
    step.value = 'review'
  } catch (error) {
    if (isOutdated(error)) await showChanges()
    else shippingError.value = t('checkout.shippingError')
  } finally {
    submittingShipping.value = false
  }
}

const submittingPayment = ref(false)
const paymentError = ref('')

/** Starts the payment and sends the customer to Mollie. */
async function onPay() {
  submittingPayment.value = true
  paymentError.value = ''

  try {
    const redirectUrl = await checkout.startPayment(cart.cart.value!.total)
    await navigateTo(redirectUrl, {external: true})
  } catch (error) {
    if (isOutdated(error)) await showChanges()
    else paymentError.value = t('checkout.paymentError')
    submittingPayment.value = false
  }
}
</script>

<template>
  <div>
    <PageBand :title="t('checkout.title')" :parents="[{label: t('cart.title'), to: '/cart'}]" />

    <div class="px-5 pb-18 pt-10">
      <div class="wrap flex flex-col gap-7">
        <ol :aria-label="t('checkout.stepsLabel')" class="flex flex-wrap gap-2.5">
          <li
            v-for="(name, index) in STEPS"
            :key="name"
            :aria-current="index === stepNumber ? 'step' : undefined"
            class="flex min-h-13 min-w-0 flex-[1_1_104px] items-center justify-center rounded-full px-1.5 text-[clamp(14px,1.5vw,18px)] font-black"
            :class="index === stepNumber ? 'bg-ink text-white' : index < stepNumber ? 'bg-sun' : 'bg-mist'"
          >
            {{ t(`checkout.steps.${name}`) }}
          </li>
        </ol>

        <div class="flex flex-wrap items-start gap-x-10 gap-y-8">
          <div class="min-w-[min(100%,300px)] flex-[999_1_560px]">
            <UForm
              v-if="step === 'address'"
              :state="address"
              :validate="validateAddress"
              class="flex flex-col gap-5"
              @submit="onAddressSubmit"
            >
              <h2 class="text-heading">{{ t('checkout.addressHeading') }}</h2>

              <div class="grid gap-4.5 sm:grid-cols-2">
                <UFormField name="firstName" :label="t('checkout.form.firstName')">
                  <UInput v-model="address.firstName" autocomplete="given-name" class="w-full" />
                </UFormField>
                <UFormField name="lastName" :label="t('checkout.form.lastName')">
                  <UInput v-model="address.lastName" autocomplete="family-name" class="w-full" />
                </UFormField>
              </div>

              <UFormField name="email" :label="t('checkout.form.email')">
                <UInput v-model="address.email" type="email" autocomplete="email" class="w-full" />
              </UFormField>

              <div class="grid grid-cols-[2fr_1fr] gap-4.5 sm:grid-cols-[3fr_1fr]">
                <UFormField name="street" :label="t('checkout.form.street')">
                  <UInput
                    v-model="address.street"
                    autocomplete="address-line1"
                    class="w-full"
                    @change="onStreetChange"
                  />
                </UFormField>
                <UFormField name="houseNumber" :label="t('checkout.form.houseNumber')">
                  <UInput v-model="address.houseNumber" autocomplete="address-line2" class="w-full" />
                </UFormField>
              </div>

              <div class="grid grid-cols-[1fr_2fr] gap-4.5 sm:grid-cols-[1fr_3fr]">
                <UFormField name="postalCode" :label="t('checkout.form.postalCode')">
                  <UInput v-model="address.postalCode" autocomplete="postal-code" class="w-full" />
                </UFormField>
                <UFormField name="city" :label="t('checkout.form.city')">
                  <UInput v-model="address.city" autocomplete="address-level2" class="w-full" />
                </UFormField>
              </div>

              <UFormField name="country" :label="t('checkout.form.country')">
                <USelect v-model="address.country" :items="countryItems" class="w-full" />
              </UFormField>

              <p v-if="addressError" role="alert" class="font-extrabold text-error">{{ addressError }}</p>

              <div class="flex flex-wrap items-center justify-between gap-4">
                <NuxtLinkLocale to="/cart" class="text-link">{{ t('checkout.backToCart') }}</NuxtLinkLocale>
                <UButton type="submit" :label="t('checkout.continueToShipping')" :loading="submittingAddress" />
              </div>
            </UForm>

            <form v-else-if="step === 'shipping'" class="flex flex-col gap-5" @submit.prevent="onShippingContinue">
              <CartShippingChoice v-model:saving="savingChoice" class="mb-3" @changed="updateShippingOptions" />

              <h2 class="text-heading">{{ t('checkout.shippingHeading') }}</h2>

              <div v-if="optionsFailed || !shipments.length" class="flex flex-col items-start gap-3">
                <p role="alert" class="font-extrabold text-error">{{ t('checkout.shippingLoadError') }}</p>
                <UButton :label="t('checkout.retry')" :loading="isUpdatingShipping" @click="reloadShipping" />
              </div>
              <section
                v-for="shipment in optionsFailed ? [] : shipments"
                :key="shipment.id"
                class="flex flex-col gap-3"
                :class="{'opacity-60': isUpdatingShipping}"
                :aria-busy="isUpdatingShipping"
              >
                <div v-if="shipment.name" class="flex flex-wrap items-baseline gap-x-3">
                  <h3 class="text-[22px]">{{ shipment.name }}</h3>
                  <span class="font-extrabold text-muted">{{ whenOf(shipment) }}</span>
                </div>
                <p v-if="!shipment.options.length && !isUpdatingShipping" class="text-lg">
                  {{ t('checkout.noShippingOptions', {email: supportEmail}) }}
                </p>
                <div
                  v-else
                  role="radiogroup"
                  :aria-label="[t('checkout.shippingHeading'), shipment.name].filter(Boolean).join(', ')"
                  class="flex flex-col gap-3"
                >
                  <label
                    v-for="option in shipment.options"
                    :key="option.id"
                    class="flex min-h-19 cursor-pointer items-center gap-4 rounded-[26px] border-4 border-mist px-5.5 py-3 text-lg font-black has-checked:border-ink"
                  >
                    <input
                      v-model="selectedOptionIds[shipment.id]"
                      type="radio"
                      :name="`shipping-${shipment.id}`"
                      :value="option.id"
                      :disabled="isUpdatingShipping"
                      class="size-6.5 flex-none accent-ink"
                    />
                    <span class="flex-1">{{ option.name }}</span>
                    <span class="whitespace-nowrap">{{
                      option.amount ? cart.format(option.amount) : t('checkout.free')
                    }}</span>
                  </label>
                </div>
              </section>

              <p v-if="shippingError" role="alert" class="font-extrabold text-error">{{ shippingError }}</p>

              <div class="flex flex-wrap items-center justify-between gap-4">
                <UButton variant="link" :label="t('checkout.back')" @click="step = 'address'" />
                <UButton
                  type="submit"
                  :label="t('checkout.continueToReview')"
                  :disabled="!hasEveryMethod || optionsFailed || isUpdatingShipping"
                  :loading="submittingShipping"
                />
              </div>
            </form>

            <div v-else class="flex flex-col gap-5">
              <h2 class="text-heading">{{ t('checkout.reviewHeading') }}</h2>

              <div class="grid gap-4.5 text-[17px] sm:grid-cols-2">
                <section class="flex flex-col items-start gap-1.5 rounded-[26px] border-3 border-mist px-5.5 py-4.5">
                  <h3 class="text-[22px]">{{ t('checkout.shippingTo') }}</h3>
                  <address class="wrap-anywhere not-italic">
                    {{ address.firstName }} {{ address.lastName }}<br />
                    {{ address.street }} {{ address.houseNumber }}<br />
                    {{ address.postalCode }} {{ address.city }}<br />
                    {{ t(`common.countries.${address.country}`) }}
                  </address>
                  <UButton variant="link" :label="t('checkout.changeAddress')" @click="step = 'address'" />
                </section>
                <section class="flex flex-col items-start gap-1.5 rounded-[26px] border-3 border-mist px-5.5 py-4.5">
                  <h3 class="text-[22px]">{{ t('checkout.shippingHeading') }}</h3>
                  <ul class="flex flex-1 flex-col gap-2">
                    <li v-for="shipment in shipments" :key="shipment.id">
                      <span v-if="shipment.name" class="block font-black">{{ shipment.name }}</span>
                      <span
                        v-if="shipment.name || shipment.ships_on || shipment.waits_for_stock"
                        class="block text-muted"
                      >
                        {{ whenOf(shipment) }}
                      </span>
                      {{ shipment.shipping_method?.name }}
                    </li>
                  </ul>
                  <UButton variant="link" :label="t('checkout.changeShipping')" @click="step = 'shipping'" />
                </section>
              </div>

              <p class="text-[17px] text-muted">{{ t('checkout.paymentInfo') }}</p>
              <p v-if="paymentError" role="alert" class="font-extrabold text-error">{{ paymentError }}</p>

              <div class="flex flex-wrap items-center justify-between gap-4">
                <UButton variant="link" :label="t('checkout.back')" @click="step = 'shipping'" />
                <UButton
                  size="xl"
                  :label="t('checkout.pay', {total: cart.total.value})"
                  :loading="submittingPayment"
                  @click="onPay"
                />
              </div>
            </div>
          </div>

          <CartOrderSummary class="min-w-[min(100%,300px)] flex-[1_1_330px]" :shipping-chosen="step === 'review'" />
        </div>
      </div>
    </div>
  </div>
</template>
