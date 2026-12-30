import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import type {H3Event} from 'h3'

const medusaFetch = vi.fn()
const getCookie = vi.fn()
let body: unknown

const methods = [
    {shipment_id: 'now', option_id: 'so_postnl'},
    {shipment_id: '2027-03-31', option_id: 'so_dhl'}
]

beforeEach(() => {
    body = {methods}
    getCookie.mockReturnValue('cart_1')
    vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
    vi.stubGlobal('readBody', async () => body)
    vi.stubGlobal('createError', (input: object) => Object.assign(new Error(), input))
    vi.stubGlobal('medusaFetch', medusaFetch)
    vi.stubGlobal('getCookie', getCookie)
})

afterEach(() => {
    vi.unstubAllGlobals()
    medusaFetch.mockReset()
    getCookie.mockReset()
})

async function callRoute() {
    const {default: handler} = await import('../../server/api/checkout/shipping-methods.post')
    return (handler as (event: H3Event) => Promise<unknown>)({} as H3Event)
}

describe('POST /api/checkout/shipping-methods', () => {
    it('requires an existing cart', async () => {
        getCookie.mockReturnValue(undefined)

        await expect(callRoute()).rejects.toMatchObject({statusCode: 400, statusMessage: 'No cart'})
        expect(medusaFetch).not.toHaveBeenCalled()
    })

    it.each([undefined, {}, {methods: []}, {methods: 'so_postnl'}, {methods: [{shipment_id: 'now'}]}])(
        'rejects %j, because Medusa would then keep the old methods',
        async (incomplete) => {
            body = incomplete

            await expect(callRoute()).rejects.toMatchObject({
                statusCode: 400,
                statusMessage: 'Missing shipping methods'
            })
            expect(medusaFetch).not.toHaveBeenCalled()
        }
    )

    it('sets a method for every shipment', async () => {
        medusaFetch.mockResolvedValue({shipping_plan: {shipments: []}})

        await expect(callRoute()).resolves.toEqual({shipping_plan: {shipments: []}})
        expect(medusaFetch).toHaveBeenCalledWith(expect.anything(), 'carts/cart_1/shipping-plan/methods', {
            method: 'POST',
            body: {methods}
        })
    })
})
