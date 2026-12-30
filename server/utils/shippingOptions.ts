import type {H3Event} from 'h3'
import type {ShipmentOptions, ShippingOption} from '#shared/utils/shippingPlan'

interface MedusaShipment {
    id: string
    /** The shipping profiles of the products in the shipment */
    shipping_profile_ids: string[]
    options: (ShippingOption & {shipping_profile_id: string})[]
}

/**
 * Lists the shipping options of every shipment in a cart, cheapest first. A letterbox parcel is only offered when
 * everything in the shipment fits through the letterbox: a parcel can carry those items too, but not the other way
 * round.
 * @param event The incoming H3 event
 * @param cartId Medusa cart id
 * @returns The shipments with their options
 */
export async function fetchShipmentOptions(event: H3Event, cartId: string): Promise<ShipmentOptions[]> {
    const {medusaBrievenbusShippingProfileId, medusaPakketShippingProfileId} = useRuntimeConfig(event)
    const {shipments} = await medusaFetch<{shipments: MedusaShipment[]}>(event, `carts/${cartId}/shipping-plan/options`)

    return shipments.map(({id, shipping_profile_ids, options}) => {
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
