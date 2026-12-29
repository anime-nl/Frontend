import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import type {H3Event} from 'h3'
import {clearCache} from '../../server/utils/cache'

interface FakeProduct {
    id: string
    title: string
    tags: string[]
    variants: object[]
}

interface MedusaQuery {
    id?: string[]
    tag_id?: string[]
    q?: string
    limit: number
    offset: number
}

const TAGS = [
    {id: 'ptag_mature', value: 'mature'},
    {id: 'ptag_other', value: 'Premature Records'}
]

const product = (id: string, tags: string[] = []): FakeProduct => ({
    id,
    title: `Title of ${id}`,
    tags,
    variants: [{calculated_price: {calculated_amount: 10, original_amount: 10}}]
})

let catalog: FakeProduct[]
let shopTags: typeof TAGS
let cookies: Record<string, string>
const medusaFetch = vi.fn()

/** Answers like Medusa: tags are searched by part of their name, products by id and tag. */
function fakeMedusa(_event: H3Event, path: string, {query}: {query: MedusaQuery}) {
    if (path === 'product-tags') {
        return Promise.resolve({product_tags: shopTags.filter(({value}) => value.toLowerCase().includes(query.q!))})
    }
    if (path.startsWith('products/')) {
        const found = catalog.find(({id}) => path === `products/${id}`)!
        return Promise.resolve({product: {...found, tags: found.tags.map((id) => TAGS.find((tag) => tag.id === id))}})
    }
    const found = catalog.filter(
        ({id, tags}) =>
            (!query.id || query.id.includes(id)) && (!query.tag_id || tags.some((t) => query.tag_id!.includes(t)))
    )
    const offset = query.offset ?? 0
    return Promise.resolve({products: found.slice(offset, offset + (query.limit ?? 100)), count: found.length})
}

beforeEach(() => {
    clearCache()
    cookies = {}
    shopTags = TAGS
    catalog = [product('a'), product('hidden', ['ptag_mature']), product('b', ['ptag_other']), product('c')]
    medusaFetch.mockReset().mockImplementation(fakeMedusa)
    vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
    vi.stubGlobal('defineSitemapEventHandler', (handler: unknown) => handler)
    vi.stubGlobal('createError', (input: object) => Object.assign(new Error(), input))
    vi.stubGlobal('getCookie', (_event: H3Event, name: string) => cookies[name])
    vi.stubGlobal('getQuery', () => ({limit: '2', region_id: 'reg_nl'}))
    vi.stubGlobal('useRuntimeConfig', () => ({medusaSalesChannelId: ''}))
    vi.stubGlobal('medusaFetch', medusaFetch)
})

afterEach(() => vi.unstubAllGlobals())

/** @returns The answer of a route's handler */
async function call<T>(route: Promise<{default: unknown}>): Promise<T> {
    const {default: handler} = await route
    return (handler as (event: H3Event) => Promise<T>)({} as H3Event)
}

const listProducts = () =>
    call<{products: FakeProduct[]; count: number; hidden_mature?: number}>(import('../../server/api/products'))
const productIds = async () => (await listProducts()).products.map(({id}) => id)

describe('mature figures in GET /api/products', () => {
    it('leaves them out, fills the page with other products and says how many are hidden', async () => {
        const {products, count, hidden_mature: hidden} = await listProducts()

        expect(products.map(({id}) => id)).toEqual(['a', 'b'])
        expect(count).toBe(3)
        expect(hidden).toBe(1)
    })

    it('leaves them out for a visitor who chose to keep them hidden', async () => {
        cookies['mature-figures'] = 'hide'

        await expect(productIds()).resolves.not.toContain('hidden')
    })

    it('shows them to a visitor who asked for them, in one request', async () => {
        cookies['mature-figures'] = 'show'

        await expect(productIds()).resolves.toEqual(['a', 'hidden'])
        expect(medusaFetch).toHaveBeenCalledTimes(1)
    })

    it('leaves them out of filtered lists, and only counts the hidden ones that match the filter', async () => {
        vi.stubGlobal('getQuery', () => ({min_price: '50'}))

        await expect(listProducts()).resolves.toMatchObject({products: [], count: 0, hidden_mature: 0})
    })

    it('keeps the sort order Medusa can do', async () => {
        vi.stubGlobal('getQuery', () => ({sort: 'newest'}))

        await listProducts()

        const scan = medusaFetch.mock.calls.find((c) => c[1] === 'products' && !c[2].query.id && !c[2].query.tag_id)
        expect(scan?.[2].query).toMatchObject({order: '-created_at', fields: 'id,variants.id'})
    })

    it('asks Medusa for the list directly when the shop has no such tag', async () => {
        shopTags = []

        await expect(productIds()).resolves.toEqual(['a', 'hidden'])
        expect(medusaFetch).toHaveBeenCalledTimes(2)
    })

    it('looks the hidden products up once for several lists', async () => {
        await listProducts()
        await listProducts()

        expect(medusaFetch.mock.calls.filter(([, path]) => path === 'product-tags')).toHaveLength(1)
    })

    it('fails instead of showing them when the lookup fails', async () => {
        medusaFetch.mockImplementation((event, path, init) =>
            path === 'product-tags' ? Promise.reject(new Error('down')) : fakeMedusa(event, path, init)
        )

        await expect(listProducts()).rejects.toMatchObject({statusCode: 500})
    })
})

describe('mature figures in GET /api/products/:id', () => {
    const getProduct = () => call<{product: FakeProduct | null}>(import('../../server/api/products/[id]'))

    it('says a mature figure is hidden, without any of its details', async () => {
        vi.stubGlobal('getRouterParam', () => 'hidden')

        await expect(getProduct()).resolves.toEqual({product: null, mature_hidden: true})
    })

    it('returns it to a visitor who asked for mature figures', async () => {
        vi.stubGlobal('getRouterParam', () => 'hidden')
        cookies['mature-figures'] = 'show'

        await expect(getProduct()).resolves.toMatchObject({product: {id: 'hidden'}})
    })

    it('returns other products to everyone', async () => {
        vi.stubGlobal('getRouterParam', () => 'b')

        await expect(getProduct()).resolves.toMatchObject({product: {id: 'b'}})
    })
})

describe('mature figures in the sitemap', () => {
    it('leaves them out, also for a visitor who asked for them', async () => {
        cookies['mature-figures'] = 'show'

        const urls = await call<{loc: string}[]>(import('../../server/api/sitemap-urls'))

        expect(urls.map(({loc}) => loc)).toContain('/product/a')
        expect(urls.map(({loc}) => loc)).not.toContain('/product/hidden')
    })
})
