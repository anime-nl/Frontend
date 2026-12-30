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

type Entry = {loc: string; images?: {loc: string}[]; lastmod?: string; _sitemap: string; alternatives: object[]}

async function callRoute() {
    const {default: handler} = await import('../../server/api/sitemap-urls')
    return (handler as unknown as (event: H3Event) => Promise<Entry[]>)({} as H3Event)
}

const products = (count: number) =>
    Array.from({length: count}, (_, index) => ({
        id: `prod_${index}`,
        updated_at: '2026-01-01T00:00:00.000Z',
        thumbnail: `https://files.test/${index}.jpg`
    }))

/** The offsets that were asked of a Medusa route. */
const offsetsOf = (route: string) =>
    medusaFetch.mock.calls.filter(([, path]) => path === route).map(([, , {query}]) => query.offset)

/**
 * Answers the requests for the catalog and for the photos.
 * @param catalog The pages of the catalog
 * @param photos The pages of products with their photos, or an error
 */
function mockMedusa(catalog: object[][], photos: object[][] | Error = [[]]) {
    medusaFetch.mockImplementation(async (_event, path: string, {query}: {query: {offset: number}}) => {
        const pages = path === 'products' ? photos : catalog
        if (pages instanceof Error) throw pages
        return {products: pages[query.offset / 100] ?? [], count: pages.flat().length}
    })
}

describe('GET /api/sitemap-urls', () => {
    it('lists a product once per locale, linked to its translations', async () => {
        mockMedusa([products(1)])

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

    it('lists every photo of a product, in every locale', async () => {
        const images = [{url: 'https://files.test/front.jpg'}, {url: 'https://files.test/back.jpg'}]
        mockMedusa([products(1)], [[{id: 'prod_0', images}]])

        const entries = (await callRoute()).filter(({loc}) => loc.endsWith('/product/prod_0'))

        const expected = [{loc: 'https://files.test/front.jpg'}, {loc: 'https://files.test/back.jpg'}]
        expect(entries.map((entry) => entry.images)).toEqual([expected, expected, expected])
    })

    it('lists the main photo of a product without other photos, as its page shows', async () => {
        mockMedusa([products(1)], [[{id: 'prod_0', images: []}]])
        expect((await callRoute()).at(-1)!.images).toEqual([{loc: 'https://files.test/0.jpg'}])
    })

    it('lists no photo for a product that has none', async () => {
        mockMedusa([[{id: 'bare', updated_at: '2026-01-01', thumbnail: null}]])
        expect((await callRoute()).at(-1)).toMatchObject({loc: '/de/product/bare', images: []})
    })

    it('still lists the products with their main photo when the other photos cannot be loaded', async () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
        mockMedusa([products(1)], new Error('timeout'))

        expect((await callRoute()).at(-1)!.images).toEqual([{loc: 'https://files.test/0.jpg'}])
        expect(consoleError).toHaveBeenCalled()
        consoleError.mockRestore()
    })

    it('lists the category pages', async () => {
        mockMedusa([[]])

        const locations = (await callRoute()).map(({loc}) => loc)

        expect(locations).toContain('/products/figures/scale-figures')
        expect(locations).toContain('/de/products/plush')
    })

    it('pages through a catalog that is larger than one page', async () => {
        const last = {id: 'last', updated_at: '2026-01-01', thumbnail: null}
        mockMedusa(
            [products(100), [last]],
            [products(100), [{id: 'last', images: [{url: 'https://files.test/last.jpg'}]}]]
        )

        const entries = await callRoute()

        expect(offsetsOf('catalog/products')).toEqual([0, 100])
        expect(offsetsOf('products')).toEqual([0, 100])
        expect(entries.at(-1)).toMatchObject({loc: '/de/product/last', images: [{loc: 'https://files.test/last.jpg'}]})
    })

    it('never asks for mature figures', async () => {
        mockMedusa([[]])
        await callRoute()
        expect(medusaFetch.mock.calls[0]![2].query).not.toHaveProperty('include_mature')
    })

    it('answers 500 when Medusa fails, instead of crashing the sitemap route', async () => {
        medusaFetch.mockRejectedValue(new Error('connect ECONNREFUSED'))
        await expect(callRoute()).rejects.toMatchObject({statusCode: 500, statusMessage: 'Could not fetch products'})
    })
})
