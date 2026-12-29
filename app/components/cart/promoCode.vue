<script lang="ts" setup>
const {t} = useI18n()
const cart = useCart()

const code = ref('')
const applying = ref(false)
const promoError = ref('')
const removing = ref<string | null>(null)

/** Applies the code that was typed and explains when it does not work. */
async function onApplyCode() {
  const trimmed = code.value.trim()
  if (!trimmed) return

  applying.value = true
  promoError.value = ''
  try {
    await cart.applyPromoCode(trimmed)
    code.value = ''
  } catch (error) {
    // ofetch's `error.data` is the whole H3 error response body, so a custom `data` field set via
    // createError({data}) lands nested at `error.data.data`, not `error.data` itself.
    const {statusMessage, data} = error as {statusMessage?: string; data?: {data?: {code?: string}}}
    // A stable `code` means the server had no Medusa-specific message to show (see
    // server/api/cart/promotions.post.ts) - translate it instead of its English fallback.
    promoError.value =
      data?.data?.code === 'invalidPromoCode' ? t('cart.promoInvalid') : (statusMessage ?? t('cart.promoInvalid'))
  } finally {
    applying.value = false
  }
}

/**
 * Removes a code from the cart.
 * @param promoCode The code to remove
 */
async function onRemoveCode(promoCode: string) {
  removing.value = promoCode
  promoError.value = ''
  try {
    await cart.removePromoCode(promoCode)
  } catch {
    promoError.value = t('cart.promoRemoveFailed')
  } finally {
    removing.value = null
  }
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <form class="flex flex-col gap-1.5" @submit.prevent="onApplyCode">
      <label for="promo-code" class="font-extrabold">{{ t('cart.promoCode') }}</label>
      <div class="flex gap-2">
        <UInput id="promo-code" v-model="code" class="min-w-0 flex-1" autocomplete="off" />
        <UButton
          type="submit"
          size="md"
          color="neutral"
          variant="outline"
          :label="t('cart.apply')"
          :loading="applying"
        />
      </div>
    </form>

    <ul v-if="cart.promotions.value.length" class="flex flex-wrap gap-2">
      <li
        v-for="promotion in cart.promotions.value"
        :key="promotion.id"
        class="flex min-h-11 items-center gap-1 rounded-full bg-sun px-4 font-black"
      >
        {{ promotion.code }}
        <button
          v-if="!promotion.is_automatic"
          type="button"
          class="-mr-2.5 grid size-9 cursor-pointer place-items-center rounded-full hover:bg-butter disabled:opacity-50"
          :aria-label="t('cart.removePromoAriaLabel', {code: promotion.code ?? ''})"
          :disabled="removing === promotion.code"
          @click="onRemoveCode(promotion.code ?? '')"
        >
          <UIcon name="i-lucide-x" class="size-5" />
        </button>
      </li>
    </ul>

    <p v-if="promoError" role="alert" class="font-extrabold text-error">{{ promoError }}</p>
  </div>
</template>
