import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import type {H3Event} from 'h3'

const medusaFetch = vi.fn()
const getCookie = vi.fn()
let body: unknown

beforeEach(() => {
    body = {mode: 'split'}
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
    const {default: handler} = await import('../../server/api/cart/shipping-choice.post')
    return (handler as (event: H3Event) => Promise<unknown>)({} as H3Event)
}

describe('POST /api/cart/shipping-choice', () => {
    it('requires an existing cart', async () => {
        getCookie.mockReturnValue(undefined)

        await expect(callRoute()).rejects.toMatchObject({statusCode: 400, statusMessage: 'No cart'})
    })

    it.each([undefined, {}, {mode: 'pigeon'}])('rejects %j', async (unknownChoice) => {
        body = unknownChoice

        await expect(callRoute()).rejects.toMatchObject({statusCode: 400, statusMessage: 'Unknown shipping choice'})
        expect(medusaFetch).not.toHaveBeenCalled()
    })

    it.each([
        [{mode: 'split'}, {mode: 'split', ships_with: {}}],
        [
            {mode: 'custom', ships_with: {item_1: '2027-03-31'}, extra: true},
            {mode: 'custom', ships_with: {item_1: '2027-03-31'}}
        ]
    ])('saves %j', async (choice, saved) => {
        body = choice
        medusaFetch.mockResolvedValue({shipping_plan: {}})

        await expect(callRoute()).resolves.toEqual({shipping_plan: {}})
        expect(medusaFetch).toHaveBeenCalledWith(expect.anything(), 'carts/cart_1/shipping-plan', {
            method: 'POST',
            body: saved
        })
    })
})
