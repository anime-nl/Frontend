import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import type {H3Event} from 'h3'

const medusaFetch = vi.fn()

beforeEach(() => {
    vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
    vi.stubGlobal('medusaFetch', medusaFetch)
})

afterEach(() => {
    vi.unstubAllGlobals()
    medusaFetch.mockReset()
})

async function callRoute() {
    const {default: handler} = await import('../../server/api/free-shipping.get')
    return (handler as (event: H3Event) => Promise<unknown>)({} as H3Event)
}

describe('GET /api/free-shipping', () => {
    it('returns the amount that is set in Medusa', async () => {
        medusaFetch.mockResolvedValue({free_shipping_from: 75})

        await expect(callRoute()).resolves.toEqual({from: 75})
        expect(medusaFetch).toHaveBeenCalledWith(expect.anything(), 'free-shipping')
    })

    it('keeps the usual amount when Medusa cannot tell, so the texts stay complete', async () => {
        medusaFetch.mockRejectedValue(Object.assign(new Error(), {statusCode: 404}))

        await expect(callRoute()).resolves.toEqual({from: 100})
    })

    it('keeps the usual amount when no price in Medusa is free', async () => {
        medusaFetch.mockResolvedValue({free_shipping_from: null})

        await expect(callRoute()).resolves.toEqual({from: 100})
    })
})
