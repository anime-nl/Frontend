import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import type {H3Event} from 'h3'

const medusaFetch = vi.fn()
const getCookie = vi.fn()
const useRuntimeConfig = vi.fn()

const BRIEVENBUS_PROFILE_ID = 'sp_brievenbus'
const PAKKET_PROFILE_ID = 'sp_pakket'

const BRIEVENBUS_OPTION = {
    id: 'so_brievenbus',
    name: 'PostNL Brievenbuspakje',
    amount: 3.95,
    shipping_profile_id: BRIEVENBUS_PROFILE_ID
}
const POSTNL_PAKKET_OPTION = {
    id: 'so_postnl_pakket',
    name: 'PostNL Pakket',
    amount: 4.95,
    shipping_profile_id: PAKKET_PROFILE_ID
}
const DPD_OPTION = {id: 'so_dpd', name: 'DPD', amount: 5.45, shipping_profile_id: PAKKET_PROFILE_ID}
const ALL_OPTIONS = [DPD_OPTION, BRIEVENBUS_OPTION, POSTNL_PAKKET_OPTION]

beforeEach(() => {
    vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
    vi.stubGlobal('createError', (input: object) => Object.assign(new Error(), input))
    vi.stubGlobal('medusaFetch', medusaFetch)
    vi.stubGlobal('getCookie', getCookie)
    vi.stubGlobal('useRuntimeConfig', useRuntimeConfig)
    useRuntimeConfig.mockReturnValue({
        medusaBrievenbusShippingProfileId: BRIEVENBUS_PROFILE_ID,
        medusaPakketShippingProfileId: PAKKET_PROFILE_ID
    })
    getCookie.mockReturnValue('cart_1')
})

afterEach(() => {
    vi.unstubAllGlobals()
    medusaFetch.mockReset()
    getCookie.mockReset()
    useRuntimeConfig.mockReset()
})

async function callRoute() {
    const {default: handler} = await import('../../server/api/checkout/shipping-options.get')
    return (handler as (event: H3Event) => Promise<unknown>)({} as H3Event)
}

/** Lets Medusa answer with one shipment whose products have the given shipping profiles. */
const mockShipment = (...shipping_profile_ids: string[]) =>
    medusaFetch.mockResolvedValue({shipments: [{id: 'now', shipping_profile_ids, options: ALL_OPTIONS}]})

/** The names of the options per shipment, in the order the customer sees them. */
async function optionNames() {
    const {shipments} = (await callRoute()) as {shipments: {id: string; options: {name: string}[]}[]}
    return shipments.map(({options}) => options.map(({name}) => name))
}

describe('GET /api/checkout/shipping-options', () => {
    it('requires an existing cart', async () => {
        getCookie.mockReturnValue(undefined)

        await expect(callRoute()).rejects.toMatchObject({statusCode: 400, statusMessage: 'No cart'})
        expect(medusaFetch).not.toHaveBeenCalled()
    })

    it('offers a letterbox parcel when everything in the shipment fits through the letterbox', async () => {
        mockShipment(BRIEVENBUS_PROFILE_ID)

        await expect(optionNames()).resolves.toEqual([['PostNL Brievenbuspakje']])
    })

    it.each([
        ['needs a parcel', [PAKKET_PROFILE_ID]],
        ['mixes letterbox and parcel products', [BRIEVENBUS_PROFILE_ID, PAKKET_PROFILE_ID]],
        ['has a product with an unknown profile', [BRIEVENBUS_PROFILE_ID, 'sp_some_other_profile']],
        ['has no profiles at all', []]
    ])('offers parcels, the cheapest first, when the shipment %s', async (_reason, profileIds) => {
        mockShipment(...profileIds)

        await expect(optionNames()).resolves.toEqual([['PostNL Pakket', 'DPD']])
    })

    it('chooses per shipment, with the prices of that shipment', async () => {
        const free = ALL_OPTIONS.map((option) => ({...option, amount: 0}))
        medusaFetch.mockResolvedValue({
            shipments: [
                {id: 'now', shipping_profile_ids: [BRIEVENBUS_PROFILE_ID], options: ALL_OPTIONS},
                {id: '2027-03-31', shipping_profile_ids: [PAKKET_PROFILE_ID], options: free}
            ]
        })

        await expect(callRoute()).resolves.toEqual({
            shipments: [
                {id: 'now', options: [{id: 'so_brievenbus', name: 'PostNL Brievenbuspakje', amount: 3.95}]},
                {
                    id: '2027-03-31',
                    options: [
                        {id: 'so_dpd', name: 'DPD', amount: 0},
                        {id: 'so_postnl_pakket', name: 'PostNL Pakket', amount: 0}
                    ]
                }
            ]
        })
        expect(medusaFetch).toHaveBeenCalledWith(expect.anything(), 'carts/cart_1/shipping-plan/options')
    })
})
