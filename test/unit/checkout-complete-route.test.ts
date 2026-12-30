import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import type {H3Event} from 'h3'
import {signOrderId} from '../../server/utils/orderToken'

const medusaFetch = vi.fn()
const getCookie = vi.fn()
const deleteCookie = vi.fn()
const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

beforeEach(() => {
    vi.stubGlobal('useRuntimeConfig', () => ({orderLinkSecret: 'test-secret'}))
    vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
    vi.stubGlobal('createError', (input: object) => Object.assign(new Error(), input))
    vi.stubGlobal('medusaFetch', medusaFetch)
    vi.stubGlobal('getCookie', getCookie)
    vi.stubGlobal('deleteCookie', deleteCookie)
})

afterEach(() => {
    vi.unstubAllGlobals()
    medusaFetch.mockReset()
    getCookie.mockReset()
    deleteCookie.mockReset()
    consoleError.mockClear()
})

/** Only the cart cookie is set, unless a test says otherwise. */
const withCart = () =>
    getCookie.mockImplementation((_event: unknown, name: string) => (name === 'cart_id' ? 'cart_1' : undefined))

/** The error Medusa returns while the Mollie plugin's authorizePayment rejects an unpaid payment. */
function mollieError(status: string) {
    return Object.assign(new Error('400 Bad Request'), {
        statusCode: 400,
        data: {type: 'invalid_data', message: `Payment is not authorized: current status is ${status}`}
    })
}

async function callRoute() {
    const {default: handler} = await import('../../server/api/checkout/complete.post')
    return (handler as (event: H3Event) => Promise<unknown>)({} as H3Event)
}

describe('POST /api/checkout/complete', () => {
    it('requires an existing cart', async () => {
        getCookie.mockReturnValue(undefined)

        await expect(callRoute()).rejects.toMatchObject({statusCode: 400, statusMessage: 'No cart'})
        expect(medusaFetch).not.toHaveBeenCalled()
    })

    it('returns an order for every shipment and clears the cart cookie', async () => {
        withCart()
        const orders = [
            {id: 'order_1', display_id: 42},
            {id: 'order_2', display_id: 43}
        ]
        medusaFetch.mockResolvedValue({orders})

        await expect(callRoute()).resolves.toEqual({
            status: 'completed',
            orders: orders.map((order) => ({...order, token: signOrderId(order.id, 'test-secret')}))
        })
        expect(medusaFetch).toHaveBeenCalledWith(expect.anything(), 'carts/cart_1/complete-shipments', {method: 'POST'})
        expect(deleteCookie).toHaveBeenCalledWith(expect.anything(), 'cart_id', {path: '/'})
    })

    it('omits the order link token when no secret is configured', async () => {
        vi.stubGlobal('useRuntimeConfig', () => ({}))
        withCart()
        medusaFetch.mockResolvedValue({orders: [{id: 'order_1', display_id: 42}]})

        await expect(callRoute()).resolves.toEqual({status: 'completed', orders: [{id: 'order_1', display_id: 42}]})
    })

    it('says the customer gets their money back when an item sold out while they were paying', async () => {
        withCart()
        medusaFetch.mockRejectedValue(
            Object.assign(new Error(), {statusCode: 400, data: {type: 'not_allowed', message: 'Not enough stock'}})
        )

        await expect(callRoute()).resolves.toEqual({status: 'refunded'})
        expect(deleteCookie).not.toHaveBeenCalled()
    })

    it.each(['open', 'pending'])('reports pending while Mollie says the payment is %s', async (mollieStatus) => {
        withCart()
        medusaFetch.mockRejectedValue(mollieError(mollieStatus))

        await expect(callRoute()).resolves.toEqual({status: 'pending'})
        expect(deleteCookie).not.toHaveBeenCalled()
    })

    it.each(['failed', 'canceled', 'expired'])(
        'reports failed when Mollie says the payment is %s',
        async (mollieStatus) => {
            withCart()
            medusaFetch.mockRejectedValue(mollieError(mollieStatus))

            await expect(callRoute()).resolves.toEqual({status: 'failed'})
            expect(deleteCookie).not.toHaveBeenCalled()
        }
    )

    it('reports pending for a Medusa error it cannot interpret instead of telling the customer they failed', async () => {
        withCart()
        medusaFetch.mockRejectedValue(Object.assign(new Error('boom'), {statusCode: 500, data: {message: 'oops'}}))

        await expect(callRoute()).resolves.toEqual({status: 'pending'})
        expect(consoleError).toHaveBeenCalled()
    })

    it('fails with 502 when Medusa cannot be reached at all', async () => {
        withCart()
        medusaFetch.mockRejectedValue(new Error('medusa unreachable'))

        await expect(callRoute()).rejects.toMatchObject({statusCode: 502, statusMessage: 'Could not complete order'})
        expect(deleteCookie).not.toHaveBeenCalled()
    })
})
