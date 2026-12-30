import {SHIPPING_MODES, type ShippingChoice, type ShippingPlan} from '#shared/utils/shippingPlan'
import {CART_ID_COOKIE} from '../../utils/cart'

/**
 * POST /api/cart/shipping-choice - saves which items the visitor wants to receive together and which apart.
 * Medusa checks the moments in `ships_with`.
 * @returns How the cart will now be shipped
 */
export default defineEventHandler(async (event) => {
    const cartId = getCookie(event, CART_ID_COOKIE)
    if (!cartId) {
        throw createError({statusCode: 400, statusMessage: 'No cart'})
    }

    const {mode, ships_with} = (await readBody<Partial<ShippingChoice>>(event)) ?? {}
    if (!mode || !SHIPPING_MODES.includes(mode)) {
        throw createError({statusCode: 400, statusMessage: 'Unknown shipping choice'})
    }

    return medusaFetch<{shipping_plan: ShippingPlan}>(event, `carts/${cartId}/shipping-plan`, {
        method: 'POST',
        body: {mode, ships_with: ships_with ?? {}}
    })
})
