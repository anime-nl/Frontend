import type {ShipmentOptions} from '#shared/utils/shippingPlan'
import {CART_ID_COOKIE} from '../../utils/cart'
import {fetchShipmentOptions} from '../../utils/shippingOptions'

/**
 * GET /api/checkout/shipping-options - the shipping options of every shipment in the cart, cheapest first.
 * @returns The shipments with their options
 */
export default defineEventHandler(async (event): Promise<{shipments: ShipmentOptions[]}> => {
    const cartId = getCookie(event, CART_ID_COOKIE)
    if (!cartId) {
        throw createError({statusCode: 400, statusMessage: 'No cart'})
    }

    return {shipments: await fetchShipmentOptions(event, cartId)}
})
