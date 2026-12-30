import type {StoreOrder} from '@medusajs/types'
import type {OrderInPurchase} from '#shared/utils/shippingPlan'
import {isValidOrderToken, signOrderId} from '../../utils/orderToken'
import {SESSION_COOKIE} from '../../utils/session'

/** Fields the order page needs on top of Medusa's defaults. */
const ORDER_FIELDS =
    '*items,*shipping_address,*shipping_methods,*fulfillments,*fulfillments.labels,+payment_status,+fulfillment_status,+email,+created_at'

/**
 * Whether the signed-in customer owns the order. Medusa's customer-scoped order list is the only
 * place the store API checks ownership, so the id is looked up there.
 * @param event The incoming H3 event
 * @param orderId Medusa order id
 * @param sessionToken The customer's session token
 * @returns True when the order is in the customer's own order list
 */
async function customerOwnsOrder(event: Parameters<typeof medusaFetch>[0], orderId: string, sessionToken: string) {
    try {
        const {orders} = await medusaFetch<{orders: {id: string}[]}>(event, 'orders', {
            token: sessionToken,
            query: {id: orderId, fields: 'id'}
        })
        return orders.length > 0
    } catch {
        return false
    }
}

/**
 * Lists the orders that were paid together. The order page still works without them, so a failure is only logged.
 * @param event The incoming H3 event
 * @param orderId One of the orders
 * @param secret Shared secret, `ORDER_LINK_SECRET`
 * @returns The orders, the given one included, each with a token for its own order page
 */
async function loadPurchase(event: Parameters<typeof medusaFetch>[0], orderId: string, secret: string | undefined) {
    try {
        const {orders} = await medusaFetch<{orders: OrderInPurchase[]}>(event, `orders/${orderId}/shipments`)
        return orders.map(({id, display_id, status, shipped, shipment}) => ({
            id,
            display_id,
            status,
            shipped,
            shipment,
            ...(secret ? {token: signOrderId(id, secret)} : {})
        }))
    } catch (error) {
        console.error('Could not load the orders that were paid together:', error)
        return []
    }
}

/**
 * GET /api/orders/:id - one order for the order page. Allowed with the signed `token` query parameter
 * from the confirmation email or checkout redirect, or for the signed-in customer who owns the order.
 * Everything else gets a 404, so the response never reveals whether an order id exists.
 * @returns The order with items, address, fulfillments and statuses, and `purchase`: the orders that were paid together
 */
export default defineEventHandler(async (event) => {
    const orderId = getRouterParam(event, 'id') ?? ''
    const {token} = getQuery(event)
    const {orderLinkSecret} = useRuntimeConfig(event)

    const sessionToken = getCookie(event, SESSION_COOKIE)
    const allowed =
        isValidOrderToken(orderId, typeof token === 'string' ? token : undefined, orderLinkSecret) ||
        (sessionToken !== undefined && (await customerOwnsOrder(event, orderId, sessionToken)))

    if (!allowed) {
        throw createError({statusCode: 404, statusMessage: 'Order not found'})
    }

    const [{order}, purchase] = await Promise.all([
        medusaFetch<{order: StoreOrder}>(event, `orders/${orderId}`, {query: {fields: ORDER_FIELDS}}),
        loadPurchase(event, orderId, orderLinkSecret)
    ])
    return {order, purchase}
})
