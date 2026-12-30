import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import type {H3Event} from 'h3'

const medusaFetch = vi.fn()

beforeEach(() => {
    vi.stubGlobal('defineSitemapEventHandler', (handler: unknown) => handler)
    vi.stubGlobal('createError', (input: object) => Object.assign(new Error(), input))
    vi.stubGlobal('medusaFetch', medusaFetch)
})

afterEach(() => {
    vi.unstubAllGlobals()
    medusaFetch.mockReset()
})

type Entry = {loc: string; lastmod?: string; _sitemap: string; alternatives: object[]}

async function callRoute() {
    const {default: handler} = await import('../../server/api/sitemap-urls')
    return (handler as unknown as (event: H3Event) => Promise<Entry[]>)({} as H3Event)
}

const products = (count: number) =>
    Array.from({length: count}, (_, index) => ({id: `prod_${index}`, updated_at: '2026-01-01T00:00:00.000Z'}))

describe('GET /api/sitemap-urls', () => {
    it('lists a product once per locale, linked to its translations', async () => {
        medusaFetch.mockResolvedValue({products: products(1), count: 1})

        const entries = (await callRoute()).filter(({loc}) => loc.endsWith('/product/prod_0'))

        expect(entries.map(({loc, _sitemap}) => [loc, _sitemap])).toEqual([
            ['/product/prod_0', 'nl-NL'],
            ['/en/product/prod_0', 'en-GB'],
            ['/de/product/prod_0', 'de-DE']
        ])
        expect(entries[0]).toMatchObject({
            lastmod: '2026-01-01T00:00:00.000Z',
            alternatives: [
                {hreflang: 'nl-NL', href: '/product/prod_0'},
                {hreflang: 'en-GB', href: '/en/product/prod_0'},
                {hreflang: 'de-DE', href: '/de/product/prod_0'}
            ]
        })
    })

    it('lists the category pages', async () => {
        medusaFetch.mockResolvedValue({products: [], count: 0})

        const locations = (await callRoute()).map(({loc}) => loc)

        expect(locations).toContain('/products/figures/scale-figures')
        expect(locations).toContain('/de/products/plush')
    })

    it('pages through a catalog that is larger than one page', async () => {
        medusaFetch
            .mockResolvedValueOnce({products: products(100), count: 101})
            .mockResolvedValueOnce({products: [{id: 'last', updated_at: '2026-01-01'}], count: 101})

        const entries = await callRoute()

        expect(medusaFetch.mock.calls.map(([, , {query}]) => query.offset)).toEqual([0, 100])
        expect(entries.at(-1)?.loc).toBe('/de/product/last')
    })

    it('never asks for mature figures', async () => {
        medusaFetch.mockResolvedValue({products: [], count: 0})
        await callRoute()
        expect(medusaFetch.mock.calls[0]![2].query).not.toHaveProperty('include_mature')
    })

    it('answers 500 when Medusa fails, instead of crashing the sitemap route', async () => {
        medusaFetch.mockRejectedValue(new Error('connect ECONNREFUSED'))
        await expect(callRoute()).rejects.toMatchObject({statusCode: 500, statusMessage: 'Could not fetch products'})
    })
})
