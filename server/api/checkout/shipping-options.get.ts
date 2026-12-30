import type {ShipmentOptions, ShippingOption} from '#shared/utils/shippingPlan'
import {CART_ID_COOKIE} from '../../utils/cart'

interface MedusaShipment {
    id: string
    /** The shipping profiles of the products in the shipment */
    shipping_profile_ids: string[]
    options: (ShippingOption & {shipping_profile_id: string})[]
}

/**
 * GET /api/checkout/shipping-options - the shipping options of every shipment in the cart, cheapest first. A letterbox
 * parcel is only offered when everything in the shipment fits through the letterbox: a parcel can carry those items
 * too, but not the other way round.
 * @returns The shipments with their options
 */
export default defineEventHandler(async (event): Promise<{shipments: ShipmentOptions[]}> => {
    const cartId = getCookie(event, CART_ID_COOKIE)
    if (!cartId) {
        throw createError({statusCode: 400, statusMessage: 'No cart'})
    }

    const {medusaBrievenbusShippingProfileId, medusaPakketShippingProfileId} = useRuntimeConfig(event)
    const {shipments} = await medusaFetch<{shipments: MedusaShipment[]}>(event, `carts/${cartId}/shipping-plan/options`)

    return {
        shipments: shipments.map(({id, shipping_profile_ids, options}) => {
            const fitsLetterbox =
                shipping_profile_ids.length > 0 &&
                shipping_profile_ids.every((profileId) => profileId === medusaBrievenbusShippingProfileId)
            const profileId = fitsLetterbox ? medusaBrievenbusShippingProfileId : medusaPakketShippingProfileId

            return {
                id,
                options: options
                    .filter((option) => option.shipping_profile_id === profileId)
                    .map(({id, name, amount}) => ({id, name, amount}))
                    .sort((a, b) => a.amount - b.amount)
            }
        })
    }
})
