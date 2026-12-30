import type {AddressRequest} from '#shared/utils/checkout'
import type {ShipmentOptions} from '#shared/utils/shippingPlan'

/**
 * Actions for the checkout flow: setting the address, listing shipping options, selecting
 * the shipping methods, and starting payment.
 * @returns The checkout action methods
 */
export function useCheckout() {
    const {locale} = useI18n()

    /**
     * Validates and sets the cart's email and address.
     * @param address Address to set
     */
    async function submitAddress(address: AddressRequest): Promise<void> {
        await $fetch('/api/checkout/address', {method: 'POST', body: address})
    }

    /**
     * Lists the shipping options for every shipment in the cart.
     * @returns The shipments with their options, cheapest first
     */
    async function fetchShippingOptions(): Promise<ShipmentOptions[]> {
        const {shipments} = await $fetch<{shipments: ShipmentOptions[]}>('/api/checkout/shipping-options')
        return shipments
    }

    /**
     * Sets the shipping method of every shipment.
     * @param optionIds The chosen shipping option id by shipment id
     */
    async function selectShippingMethods(optionIds: Record<string, string>): Promise<void> {
        const methods = Object.entries(optionIds).map(([shipment_id, option_id]) => ({shipment_id, option_id}))
        await $fetch('/api/checkout/shipping-methods', {method: 'POST', body: {methods}})
    }

    /**
     * Creates a Mollie payment session for the cart. Mollie sends the customer back to the page in their own language.
     * @param total The total the customer sees. The server refuses when the cart costs something else by now
     * @returns The URL to redirect the customer to for payment
     */
    async function startPayment(total: number): Promise<string> {
        const {redirect_url} = await $fetch<{redirect_url: string}>('/api/checkout/payment-session', {
            method: 'POST',
            body: {total, locale: locale.value}
        })
        return redirect_url
    }

    return {submitAddress, fetchShippingOptions, selectShippingMethods, startPayment}
}
