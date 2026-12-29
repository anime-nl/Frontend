<script setup lang="ts">
import type {StoreShippingOption} from '@medusajs/types'
import {checkoutCountries, splitStreetAndHouseNumber, validateAddressRequest} from '#shared/utils/checkout'
import type {AddressRequest} from '#shared/utils/checkout'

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

const shippingOptions = ref<StoreShippingOption[]>([])
const selectedOptionId = ref('')
const selectedShippingMethod = computed(() => cart.cart.value?.shipping_methods?.[0])

const submittingAddress = ref(false)
const addressError = ref('')

/** Saves the address and moves on to the shipping methods that are possible for it. */
async function onAddressSubmit() {
  submittingAddress.value = true
  addressError.value = ''

  try {
    await checkout.submitAddress(address)
    await cart.refresh()

    shippingOptions.value = (await checkout.fetchShippingOptions()).sort((a, b) => a.amount - b.amount)
    const chosenBefore = selectedShippingMethod.value?.shipping_option_id
    selectedOptionId.value =
      shippingOptions.value.find(({id}) => id === chosenBefore)?.id ?? shippingOptions.value[0]?.id ?? ''

    step.value = 'shipping'
  } catch {
    addressError.value = t('checkout.addressError')
  } finally {
    submittingAddress.value = false
  }
}

const submittingShipping = ref(false)
const shippingError = ref('')

/** Saves the shipping method and moves on to the review. */
async function onShippingContinue() {
  submittingShipping.value = true
  shippingError.value = ''

  try {
    await checkout.selectShippingMethod(selectedOptionId.value)
    await cart.refresh()
    step.value = 'review'
  } catch {
    shippingError.value = t('checkout.shippingError')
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
    const redirectUrl = await checkout.startPayment()
    await navigateTo(redirectUrl, {external: true})
  } catch {
    paymentError.value = t('checkout.paymentError')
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
              <h2 id="shipping-heading" class="text-heading">{{ t('checkout.shippingHeading') }}</h2>

              <p v-if="!shippingOptions.length" class="text-lg">
                {{ t('checkout.noShippingOptions', {email: supportEmail}) }}
              </p>
              <div v-else role="radiogroup" aria-labelledby="shipping-heading" class="flex flex-col gap-3">
                <label
                  v-for="option in shippingOptions"
                  :key="option.id"
                  class="flex min-h-19 cursor-pointer items-center gap-4 rounded-[26px] border-4 border-mist px-5.5 py-3 text-lg font-black has-checked:border-ink"
                >
                  <input
                    v-model="selectedOptionId"
                    type="radio"
                    name="shipping"
                    :value="option.id"
                    class="size-6.5 flex-none accent-ink"
                  />
                  <span class="flex-1">{{ option.name }}</span>
                  <span class="whitespace-nowrap">{{
                    option.amount ? cart.format(option.amount) : t('checkout.free')
                  }}</span>
                </label>
              </div>

              <p v-if="shippingError" role="alert" class="font-extrabold text-error">{{ shippingError }}</p>

              <div class="flex flex-wrap items-center justify-between gap-4">
                <UButton variant="link" :label="t('checkout.back')" @click="step = 'address'" />
                <UButton
                  type="submit"
                  :label="t('checkout.continueToReview')"
                  :disabled="!selectedOptionId"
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
                  <span class="flex-1">{{ selectedShippingMethod?.name }}</span>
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

          <CartOrderSummary
            class="min-w-[min(100%,300px)] flex-[1_1_330px]"
            :shipping-chosen="step === 'review' && !!selectedShippingMethod"
          />
        </div>
      </div>
    </div>
  </div>
</template>
