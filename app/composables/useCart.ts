import type {StoreCart, StoreCartPromotion} from '@medusajs/types'
import {formatCurrency} from '#shared/utils/currency'
import type {ShippingChoice, ShippingPlan} from '#shared/utils/shippingPlan'

/**
 * The visitor's cart, identified server-side by the cart_id cookie. Shared across every consumer via the 'cart' key.
 * @returns Cart state and totals, plus updateItem/removeItem, the promo code functions and chooseShipping to change it
 */
export function useCart() {
    const requestEvent = useRequestEvent()
    const {localeProperties} = useI18n()
    const {from: freeShippingFrom} = useFreeShipping()
    const {data, pending, refresh} = useFetch<{cart: StoreCart | null; shipping_plan?: ShippingPlan | null}>(
        '/api/cart',
        {
            key: 'cart',
            onResponse: ({response}) => forwardSetCookie(requestEvent, response)
        }
    )

    const cart = computed(() => data.value?.cart ?? null)
    const items = computed(() => cart.value?.items ?? [])
    const shippingPlan = computed(() => data.value?.shipping_plan ?? null)
    const count = computed(() => items.value.reduce((sum, item) => sum + item.quantity, 0))

    const format = (amount: number) => {
        const currency = cart.value?.currency_code
        return currency ? formatCurrency(amount, currency, localeProperties.value.language!) : null
    }

    // The excl./incl.-VAT breakdown uses items-only, same-basis fields (item_subtotal and
    // original_item_tax_total are both pre-discount) so that excl. VAT + VAT - discount reconciles
    // to item_total. cart.subtotal/tax_total mix pre- and post-discount, cart-level (shipping-inclusive)
    // amounts and do not add up to a displayable breakdown.
    const subtotal = computed(() => (cart.value?.item_subtotal != null ? format(cart.value.item_subtotal) : null))
    const total = computed(() => (cart.value?.total != null ? format(cart.value.total) : null))
    const taxTotal = computed(() =>
        cart.value?.original_item_tax_total != null ? format(cart.value.original_item_tax_total) : null
    )
    const discountTotal = computed(() => (cart.value?.discount_total ? format(cart.value.discount_total) : null))
    const subtotalInclTax = computed(() => (cart.value?.item_total != null ? format(cart.value.item_total) : null))
    const shippingTotal = computed(() =>
        cart.value?.shipping_total != null ? format(cart.value.shipping_total) : null
    )
    const totalTax = computed(() => (cart.value?.tax_total != null ? format(cart.value.tax_total) : null))
    /** The value of every shipment, because shipping is free per shipment. Without a plan everything ships together. */
    const shipmentTotals = computed(
        () => shippingPlan.value?.shipments.map(({item_total}) => item_total) ?? [cart.value?.item_total ?? 0]
    )
    const isShippingFree = computed(() =>
        shipmentTotals.value.every((itemTotal) => itemTotal >= freeShippingFrom.value)
    )
    /** Shipping costs of a pre-order can still change until it is released. */
    const paysPreorderShipping = computed(
        () =>
            shippingPlan.value?.shipments.some(
                ({ships_on, item_total}) => ships_on && item_total < freeShippingFrom.value
            ) ?? false
    )
    const promotions = computed<StoreCartPromotion[]>(() => cart.value?.promotions ?? [])

    /**
     * Sets a line item to an exact quantity.
     * @param itemId Cart line item id
     * @param quantity New quantity for the line item
     */
    async function updateItem(itemId: string, quantity: number) {
        await $fetch(`/api/cart/items/${itemId}`, {method: 'PUT', body: {quantity}})
        await refresh()
    }

    /**
     * Removes a line item from the cart entirely.
     * @param itemId Cart line item id
     */
    async function removeItem(itemId: string) {
        await $fetch(`/api/cart/items/${itemId}`, {method: 'DELETE'})
        await refresh()
    }

    /**
     * Applies a promo code to the cart.
     * @param code Promo code to apply
     */
    async function applyPromoCode(code: string) {
        await $fetch('/api/cart/promotions', {method: 'POST', body: {code}})
        await refresh()
    }

    /**
     * Removes an already-applied promo code from the cart.
     * @param code Promo code to remove
     */
    async function removePromoCode(code: string) {
        await $fetch('/api/cart/promotions', {method: 'DELETE', body: {code}})
        await refresh()
    }

    /**
     * Saves which items the visitor wants to receive together and which apart.
     * @param choice The visitor's choice
     */
    async function chooseShipping(choice: ShippingChoice) {
        await $fetch('/api/cart/shipping-choice', {method: 'POST', body: choice})
        await refresh()
    }

    return {
        cart,
        items,
        shippingPlan,
        count,
        subtotal,
        total,
        taxTotal,
        discountTotal,
        subtotalInclTax,
        shippingTotal,
        totalTax,
        shipmentTotals,
        isShippingFree,
        paysPreorderShipping,
        promotions,
        format,
        pending,
        refresh,
        updateItem,
        removeItem,
        applyPromoCode,
        removePromoCode,
        chooseShipping
    }
}
