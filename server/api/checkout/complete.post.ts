import {CART_ID_COOKIE} from '../../utils/cart'
import {signOrderId} from '../../utils/orderToken'

interface PlacedOrder {
    id: string
    display_id: number
}

/** Mollie payment statuses that can never turn into a paid payment anymore. */
const FINAL_FAILED_MOLLIE_STATUSES = ['failed', 'canceled', 'expired']

/**
 * Reads the Mollie payment status out of the error Medusa returns when the Mollie plugin rejects an
 * unpaid payment during cart completion. The plugin throws "Payment is not authorized: current status
 * is <status>" and offers no other way to learn the status, so this is the only signal available
 * without giving the Nuxt server its own Mollie API key.
 * @param error Error thrown by the Medusa request
 * @returns The Mollie status named in the error message, or undefined if the message has none
 */
function mollieStatusFromError(error: unknown): string | undefined {
    const message = (error as {data?: {message?: unknown}}).data?.message
    if (typeof message !== 'string') return undefined

    return /current status is (\w+)/.exec(message)?.[1]
}

/**
 * POST /api/checkout/complete - turns the cart identified by the cart_id cookie into orders after a Mollie payment:
 * one order per shipment. Mollie's redirect URL carries no cart id, so the cookie is the only identifier available
 * when the browser returns here. Safe to call repeatedly: Medusa returns the existing orders for a cart that is already
 * completed, for example by Mollie's webhook.
 * @returns The orders with a token for their order pages on success, or a pending, failed or refunded status otherwise
 */
export default defineEventHandler(async (event) => {
    const cartId = getCookie(event, CART_ID_COOKIE)
    if (!cartId) {
        throw createError({statusCode: 400, statusMessage: 'No cart'})
    }

    let orders: PlacedOrder[]
    try {
        const response = await medusaFetch<{orders: PlacedOrder[]}>(event, `carts/${cartId}/complete-shipments`, {
            method: 'POST'
        })
        orders = response.orders
    } catch (error) {
        console.error('Could not complete cart:', error)

        // No status code means Medusa never answered, which says nothing about the payment.
        if (!(error as {statusCode?: number}).statusCode) {
            throw createError({statusCode: 502, statusMessage: 'Could not complete order'})
        }

        // Medusa checks the payment first, so this is a paid cart with an item that sold out in the meantime, or a promo
        // code that reached its limit. Medusa refunds it when Mollie's webhook arrives.
        if ((error as {data?: {type?: string}}).data?.type === 'not_allowed') return {status: 'refunded' as const}

        // Only a payment Mollie has given up on is shown as failed; anything unclear stays pending so
        // a customer whose payment went through is never told it failed.
        const mollieStatus = mollieStatusFromError(error)
        const failed = mollieStatus !== undefined && FINAL_FAILED_MOLLIE_STATUSES.includes(mollieStatus)
        return {status: failed ? ('failed' as const) : ('pending' as const)}
    }

    deleteCookie(event, CART_ID_COOKIE, {path: '/'})

    const {orderLinkSecret} = useRuntimeConfig(event)
    return {
        status: 'completed' as const,
        orders: orders.map(({id, display_id}) => ({
            id,
            display_id,
            ...(orderLinkSecret ? {token: signOrderId(id, orderLinkSecret)} : {})
        }))
    }
})
