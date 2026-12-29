import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import type {H3Event} from 'h3'

vi.mock('../../server/utils/matureProducts', () => ({
    wantsMature: () => false,
    fetchMatureIds: () => Promise.resolve(new Set())
}))

const medusaFetch = vi.fn()

beforeEach(() => {
    vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
    vi.stubGlobal('getQuery', () => ({category_id: ['pcat_1']}))
    vi.stubGlobal('createError', (input: object) => Object.assign(new Error(), input))
    vi.stubGlobal('medusaFetch', medusaFetch)
})

afterEach(() => {
    vi.unstubAllGlobals()
    medusaFetch.mockReset()
})

async function callRoute() {
    const {default: handler} = await import('../../server/api/products')
    return (handler as (event: H3Event) => Promise<unknown>)({} as H3Event)
}

describe('GET /api/products', () => {
    it('passes the request query on to Medusa', async () => {
        medusaFetch.mockResolvedValue({products: [{id: 'prod_1'}], count: 1})

        await expect(callRoute()).resolves.toEqual({products: [{id: 'prod_1'}], count: 1})
        expect(medusaFetch).toHaveBeenCalledWith(expect.anything(), 'products', {
            query: {category_id: ['pcat_1'], fields: '+metadata'}
        })
    })

    it('keeps the fields the caller asked for and adds the metadata, which holds the pre-order release date', async () => {
        vi.stubGlobal('getQuery', () => ({fields: 'title,thumbnail'}))
        medusaFetch.mockResolvedValue({products: [], count: 0})

        await callRoute()

        expect(medusaFetch.mock.calls[0]?.[2]).toEqual({query: {fields: 'title,thumbnail,+metadata'}})
    })

    it('answers 500 when Medusa fails', async () => {
        medusaFetch.mockRejectedValue(new Error('connect ECONNREFUSED'))

        await expect(callRoute()).rejects.toMatchObject({statusCode: 500, statusMessage: 'Could not fetch products'})
    })
})

describe('GET /api/products with filters Medusa cannot do', () => {
    interface FakeProduct {
        id: string
        variants: object[]
    }

    interface MedusaQuery {
        id?: string[]
        fields: string
        limit: number
        offset: number
    }

    const product = (id: string, amount: number, extra: object = {}): FakeProduct => ({
        id,
        variants: [
            {calculated_price: {calculated_amount: amount, original_amount: amount}, inventory_quantity: 1, ...extra}
        ]
    })

    /**
     * Makes medusaFetch answer like Medusa: it honours id, limit and offset, and returns products in its own
     * order, never in the order of the requested ids.
     * @param catalog The products Medusa has, in Medusa's order
     */
    function stubCatalog(catalog: FakeProduct[]) {
        medusaFetch.mockImplementation((_event: H3Event, _path: string, {query}: {query: MedusaQuery}) => {
            const found = catalog.filter(({id}) => !query.id || query.id.includes(id))
            const page = found.slice(query.offset, query.offset + query.limit)
            return Promise.resolve({products: page, count: found.length})
        })
    }

    function stubQuery(query: Record<string, unknown>) {
        vi.stubGlobal('getQuery', () => query)
    }

    /** @returns The query of every request sent to Medusa, in order */
    const medusaQueries = () => medusaFetch.mock.calls.map((call) => (call[2] as {query: MedusaQuery}).query)

    /** @returns The route's answer, with only the ids of its products */
    async function callRouteForIds() {
        const {products, ...rest} = (await callRoute()) as {products: FakeProduct[]; count: number}
        return {ids: products.map(({id}) => id), ...rest}
    }

    it('translates the newest and title sorts to a Medusa order', async () => {
        stubQuery({sort: 'newest', q: 'goku'})
        medusaFetch.mockResolvedValue({products: [], count: 0})

        await callRoute()

        expect(medusaFetch).toHaveBeenCalledWith(expect.anything(), 'products', {
            query: {q: 'goku', order: '-created_at', fields: '+metadata'}
        })
    })

    it('filters on price across the whole catalog and pages the result', async () => {
        stubQuery({min_price: '10', max_price: '30', limit: '1', offset: '1', fields: '*variants.calculated_price'})
        stubCatalog([product('cheap', 5), product('a', 15), product('b', 25), product('dear', 50)])

        await expect(callRouteForIds()).resolves.toEqual({
            ids: ['b'],
            count: 2,
            offset: 1,
            limit: 1,
            hidden_mature: 0
        })
    })

    it('reads a catalog of 639 products in one request, and the full data of only the page it returns', async () => {
        stubQuery({min_price: '10', limit: '24'})
        stubCatalog(Array.from({length: 639}, (_, i) => product(`p${i}`, 10)))

        const {ids, count} = await callRouteForIds()

        expect(count).toBe(639)
        expect(medusaFetch).toHaveBeenCalledTimes(2)
        expect(medusaQueries()[1]?.id).toEqual(ids)
        expect(ids).toHaveLength(24)
    })

    it('scans with only the price fields when no stock is needed, because stock is slow to look up', async () => {
        stubQuery({min_price: '10', region_id: 'reg_nl', category_id: ['pcat_1'], limit: '12', fields: 'title'})
        stubCatalog([])

        await callRoute()

        expect(medusaQueries()[0]).toEqual({
            region_id: 'reg_nl',
            category_id: ['pcat_1'],
            fields: 'id,variants.id,variants.calculated_price.calculated_amount,variants.calculated_price.original_amount',
            limit: 1000,
            offset: 0
        })
    })

    it('scans with only the stock fields when no price is needed', async () => {
        stubQuery({in_stock: 'true'})
        stubCatalog([])

        await callRoute()

        expect(medusaQueries()[0]?.fields).toBe(
            'id,variants.id,variants.inventory_quantity,variants.manage_inventory,variants.allow_backorder'
        )
    })

    it.each([{on_sale: 'true'}, {sort: 'price_asc'}, {max_price: '10'}])('scans prices for %o', async (query) => {
        stubQuery({...query, in_stock: 'true'})
        stubCatalog([])

        await callRoute()

        expect(medusaQueries()[0]?.fields).toContain('variants.calculated_price.calculated_amount')
        expect(medusaQueries()[0]?.fields).toContain('variants.inventory_quantity')
    })

    it('asks for the page with the fields the caller wanted, plus the metadata and stock', async () => {
        stubQuery({in_stock: 'true', region_id: 'reg_nl', fields: 'title', limit: '12'})
        stubCatalog([product('a', 10)])

        await callRoute()

        expect(medusaQueries()[1]).toEqual({
            region_id: 'reg_nl',
            fields: 'title,+metadata,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder',
            id: ['a'],
            limit: 1,
            offset: 0
        })
    })

    it('answers an empty list when nothing matches, without asking for products by an empty id list', async () => {
        stubQuery({min_price: '100'})
        stubCatalog([product('cheap', 5)])

        await expect(callRouteForIds()).resolves.toMatchObject({ids: [], count: 0})
        expect(medusaFetch).toHaveBeenCalledTimes(1)
    })

    it('keeps scanning until it has seen every product', async () => {
        stubQuery({min_price: '10', limit: '1', offset: '1000'})
        stubCatalog(Array.from({length: 1001}, (_, i) => product(`p${i}`, 10)))

        await expect(callRouteForIds()).resolves.toMatchObject({ids: ['p1000'], count: 1001})
        expect(medusaQueries()[1]).toMatchObject({offset: 1000})
    })

    it('splits a large page into requests of 100 ids, so the URL stays short enough for Medusa', async () => {
        const all = Array.from({length: 150}, (_, i) => product(`p${i}`, 10))
        stubQuery({min_price: '10', limit: '500'})
        stubCatalog(all)

        const {ids} = await callRouteForIds()

        expect(ids).toEqual(all.map(({id}) => id))
        expect(medusaQueries().map((query) => query.id?.length)).toEqual([undefined, 100, 50])
    })

    it('leaves out a product that was removed after the scan', async () => {
        stubQuery({min_price: '10'})
        medusaFetch
            .mockResolvedValueOnce({products: [product('gone', 10), product('kept', 10)], count: 2})
            .mockResolvedValueOnce({products: [product('kept', 10)], count: 1})

        await expect(callRouteForIds()).resolves.toMatchObject({ids: ['kept']})
    })

    it('only returns products that are in stock when asked to', async () => {
        stubQuery({in_stock: 'true'})
        stubCatalog([product('sold out', 10, {inventory_quantity: 0}), product('available', 10)])

        await expect(callRouteForIds()).resolves.toMatchObject({ids: ['available'], count: 1})
    })

    it('only returns products that are on sale when asked to', async () => {
        stubQuery({on_sale: 'true'})
        stubCatalog([
            product('regular', 10),
            {id: 'sale', variants: [{calculated_price: {calculated_amount: 8, original_amount: 10}}]}
        ])

        await expect(callRouteForIds()).resolves.toMatchObject({ids: ['sale'], count: 1})
    })

    it('sorts by price', async () => {
        stubQuery({sort: 'price_desc'})
        stubCatalog([product('cheap', 5), product('dear', 50)])

        await expect(callRouteForIds()).resolves.toMatchObject({ids: ['dear', 'cheap']})
    })
})
