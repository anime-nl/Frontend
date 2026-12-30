import {DEFAULT_FREE_SHIPPING_FROM} from '#shared/utils/shipping'

/**
 * GET /api/free-shipping - from which value a shipment is free, as set on the shipping prices in the Medusa admin.
 * @returns The value of the items with VAT, after discounts, or the usual one when Medusa has no answer
 */
export default defineEventHandler(async (event): Promise<{from: number}> => {
    try {
        const {free_shipping_from} = await medusaFetch<{free_shipping_from: number | null}>(event, 'free-shipping')
        return {from: free_shipping_from ?? DEFAULT_FREE_SHIPPING_FROM}
    } catch {
        return {from: DEFAULT_FREE_SHIPPING_FROM}
    }
})
