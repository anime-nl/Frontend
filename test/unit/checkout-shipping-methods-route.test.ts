import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import type {H3Event} from 'h3'

const medusaFetch = vi.fn()
const getCookie = vi.fn()
let body: unknown

const methods = [
    {shipment_id: 'now', option_id: 'so_postnl'},
    {shipment_id: '2027-03-31', option_id: 'so_dhl'}
]

/** What Medusa offers: the first shipment fits through a letterbox, the second does not. */
const offered = {
    shipments: [
        {
            id: 'now',
            shipping_profile_ids: ['sp_brievenbus'],
            options: [{id: 'so_postnl', name: 'PostNL', amount: 3.95, shipping_profile_id: 'sp_brievenbus'}]
        },
        {
            id: '2027-03-31',
            shipping_profile_ids: ['sp_pakket'],
            options: [
                {id: 'so_postnl', name: 'PostNL', amount: 3.95, shipping_profile_id: 'sp_brievenbus'},
                {id: 'so_dhl', name: 'DHL', amount: 4.95, shipping_profile_id: 'sp_pakket'}
            ]
        }
    ]
}

beforeEach(() => {
    vi.stubGlobal('useRuntimeConfig', () => ({
        medusaBrievenbusShippingProfileId: 'sp_brievenbus',
        medusaPakketShippingProfileId: 'sp_pakket'
    }))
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

    it.each([
        ['a letterbox parcel for something that does not fit', {shipment_id: '2027-03-31', option_id: 'so_postnl'}],
        ['a shipment that no longer exists', {shipment_id: 'later', option_id: 'so_dhl'}]
    ])('refuses %s', async (_reason, method) => {
        body = {methods: [method]}
        medusaFetch.mockResolvedValueOnce(offered)

        await expect(callRoute()).rejects.toMatchObject({
            statusCode: 400,
            statusMessage: 'Shipping method not available'
        })
        expect(medusaFetch).toHaveBeenCalledTimes(1)
    })

    it('sets a method for every shipment', async () => {
        medusaFetch.mockResolvedValueOnce(offered).mockResolvedValueOnce({shipping_plan: {shipments: []}})

        await expect(callRoute()).resolves.toEqual({shipping_plan: {shipments: []}})
        expect(medusaFetch).toHaveBeenCalledWith(expect.anything(), 'carts/cart_1/shipping-plan/methods', {
            method: 'POST',
            body: {methods}
        })
    })
})
