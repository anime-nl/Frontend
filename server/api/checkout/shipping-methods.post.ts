import type {ShippingPlan} from '#shared/utils/shippingPlan'
import {CART_ID_COOKIE} from '../../utils/cart'

interface ShippingMethodsBody {
    methods?: {shipment_id?: unknown; option_id?: unknown}[]
}

/**
 * POST /api/checkout/shipping-methods - sets the shipping method of every shipment in the cart.
 * @returns How the cart will be shipped, with the chosen methods
 */
export default defineEventHandler(async (event) => {
    const cartId = getCookie(event, CART_ID_COOKIE)
    if (!cartId) {
        throw createError({statusCode: 400, statusMessage: 'No cart'})
    }

    const {methods} = (await readBody<ShippingMethodsBody>(event)) ?? {}
    const isComplete =
        Array.isArray(methods) &&
        methods.length > 0 &&
        methods.every(({shipment_id, option_id}) => typeof shipment_id === 'string' && typeof option_id === 'string')
    if (!isComplete) {
        throw createError({statusCode: 400, statusMessage: 'Missing shipping methods'})
    }

    return medusaFetch<{shipping_plan: ShippingPlan}>(event, `carts/${cartId}/shipping-plan/methods`, {
        method: 'POST',
        body: {methods: methods.map(({shipment_id, option_id}) => ({shipment_id, option_id}))}
    })
})
