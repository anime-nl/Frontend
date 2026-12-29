import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import type {H3Event} from 'h3'

const medusaFetch = vi.fn()
let query: Record<string, unknown>
let matureCookie: string | undefined

beforeEach(() => {
    query = {}
    matureCookie = undefined
    medusaFetch.mockResolvedValue({products: []})
    vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
    vi.stubGlobal('getQuery', () => query)
    vi.stubGlobal('getRouterParam', () => 'prod_1')
    vi.stubGlobal('getCookie', () => matureCookie)
    vi.stubGlobal('createError', (input: object) => Object.assign(new Error(), input))
    vi.stubGlobal('medusaFetch', medusaFetch)
})

afterEach(() => {
    vi.unstubAllGlobals()
    medusaFetch.mockReset()
})

const routes = {
    products: () => import('../../server/api/catalog/products.get'),
    preorders: () => import('../../server/api/catalog/preorders.get'),
    series: () => import('../../server/api/catalog/series.get'),
    related: () => import('../../server/api/catalog/related/[id].get')
}

async function call(route: keyof typeof routes) {
    const {default: handler} = await routes[route]()
    return (handler as unknown as (event: H3Event) => Promise<unknown>)({} as H3Event)
}

describe('GET /api/catalog/products', () => {
    it('forwards the filters it knows and leaves out empty ones', async () => {
        query = {q: 'miku', sort: 'price_asc', limit: '12', min_price: '', fields: '*', region_id: 'reg_x'}
        await call('products')
        expect(medusaFetch).toHaveBeenCalledWith(expect.anything(), 'catalog/products', {
            query: {q: 'miku', sort: 'price_asc', limit: '12'}
        })
    })

    it.each([
        ['figures', {type: 'Figures'}],
        ['nendoroids', {category: 'nendoroids'}],
        ['unknown', {}]
    ])('translates the category %s for Medusa', async (category, expected) => {
        query = {category}
        await call('products')
        expect(medusaFetch.mock.calls[0]![2]).toEqual({query: expected})
    })

    it('answers 502 when Medusa fails', async () => {
        medusaFetch.mockRejectedValue(new Error('connect ECONNREFUSED'))
        await expect(call('products')).rejects.toMatchObject({statusCode: 502})
    })
})

describe('the other catalog routes', () => {
    it('forward the number of months and products per month', async () => {
        query = {months: '2', limit: '4', x: 'y'}
        await call('preorders')
        expect(medusaFetch).toHaveBeenCalledWith(expect.anything(), 'catalog/preorders', {
            query: {months: '2', limit: '4'}
        })
    })

    it('ask for four related products', async () => {
        await call('related')
        expect(medusaFetch).toHaveBeenCalledWith(expect.anything(), 'catalog/products/prod_1/related', {
            query: {limit: 4}
        })
    })
})

describe.each(Object.keys(routes) as (keyof typeof routes)[])('mature figures in the %s route', (route) => {
    it('stay out when only the request asks for them', async () => {
        query = {include_mature: 'true'}
        await call(route)
        expect(medusaFetch.mock.calls[0]![2].query).not.toHaveProperty('include_mature')
    })

    it('are included once the visitor chose to see them', async () => {
        matureCookie = 'show'
        await call(route)
        expect(medusaFetch.mock.calls[0]![2].query).toMatchObject({include_mature: true})
    })
})
