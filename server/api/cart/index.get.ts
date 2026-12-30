import type {StoreCart} from '@medusajs/types'
import type {ShippingPlan} from '#shared/utils/shippingPlan'
import {CART_FIELDS, CART_ID_COOKIE} from '../../utils/cart'

/**
 * Loads how the cart will be shipped. The cart still works without it, so a failure is only logged.
 * @param event The incoming H3 event
 * @param cartId The visitor's cart
 * @returns The shipping plan, or null when Medusa cannot give one
 */
async function loadShippingPlan(event: Parameters<typeof medusaFetch>[0], cartId: string) {
    try {
        const {shipping_plan} = await medusaFetch<{shipping_plan: ShippingPlan}>(event, `carts/${cartId}/shipping-plan`)
        return shipping_plan
    } catch (error) {
        console.error('Could not load the shipping plan:', error)
        return null
    }
}

/**
 * GET /api/cart - the visitor's cart, identified by the cart_id cookie.
 * @returns The cart and how it will be shipped, or null if there is no cart cookie, it points at a cart Medusa no longer has,
 *   or that cart has already been completed into an order
 */
export default defineEventHandler(async (event) => {
    const cartId = getCookie(event, CART_ID_COOKIE)
    if (!cartId) return {cart: null}

    try {
        const {cart} = await medusaFetch<{cart: StoreCart}>(event, `carts/${cartId}`, {query: {fields: CART_FIELDS}})

        // A completed cart keeps existing in Medusa, attached to its order, so it must be treated
        // the same as a gone cart - otherwise a visitor returning from checkout keeps seeing their
        // old, now-completed cart until the cookie happens to expire or get overwritten.
        if (cart.completed_at) {
            deleteCookie(event, CART_ID_COOKIE, {path: '/'})
            return {cart: null}
        }

        return {cart, shipping_plan: cart.items?.length ? await loadShippingPlan(event, cartId) : null}
    } catch (error) {
        const {statusCode, response} = error as {statusCode?: number; response?: {status?: number}}
        if (statusCode === 404 || response?.status === 404) {
            deleteCookie(event, CART_ID_COOKIE, {path: '/'})
            return {cart: null}
        }
        throw createError({statusCode: 500, statusMessage: 'Could not load cart'})
    }
})
