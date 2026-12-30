import {createServer} from 'node:http'
import type {AddressInfo} from 'node:net'
import {catalogProduct} from '../fixtures/catalogProduct'

export interface FakeMedusaProduct {
    id: string
    title: string
    thumbnail: string
    tags: {id: string; value: string}[]
}

/**
 * @param product A product in the store
 * @returns The same product as the catalog routes list it
 */
const toCatalogProduct = ({id, title, thumbnail}: FakeMedusaProduct) =>
    catalogProduct({id, title, thumbnail, type: 'Figures', series: null})

/**
 * Starts a small stand-in for Medusa's store API, for tests that render real product pages. Like the real one, its
 * catalog routes leave out products tagged "Mature" unless asked for them.
 * @param catalog The products in the store
 * @returns The server's base URL, as MEDUSA_SERVER_URL expects it, and a function to stop it
 */
export async function startFakeMedusa(catalog: FakeMedusaProduct[]) {
    const tags = [...new Map(catalog.flatMap((product) => product.tags).map((tag) => [tag.id, tag])).values()]

    /** @returns The answer to a store API request, or undefined when the path is unknown */
    function answer({pathname, searchParams}: URL) {
        const path = pathname.replace('/store/', '')
        const all = (name: string) =>
            [...searchParams].filter(([key]) => key === name || key.startsWith(`${name}[`)).map(([, value]) => value)

        if (path === 'regions') {
            return {regions: [{id: 'reg_nl', currency_code: 'eur', countries: [{iso_2: 'nl'}]}]}
        }
        if (path === 'free-shipping') return {free_shipping_from: 75}
        if (path.startsWith('catalog/')) {
            const mature = catalog.filter((product) => product.tags.some(({value}) => value === 'Mature'))
            const withMature = searchParams.get('include_mature') === 'true'
            const shown = catalog.filter((product) => withMature || !mature.includes(product)).map(toCatalogProduct)
            const hidden_mature = withMature ? 0 : mature.length

            if (path === 'catalog/products') return {products: shown, count: shown.length, offset: 0, hidden_mature}
            if (path === 'catalog/preorders') return {months: [], hidden_mature}
            if (path === 'catalog/series') return {series: []}
            return {products: shown, series: null}
        }
        if (path === 'product-types') return {product_types: [{id: 'ptyp_figures', value: 'Figures'}]}
        if (path === 'product-categories') return {product_categories: []}
        if (path === 'collections') return {collections: []}
        if (path === 'product-tags') {
            const q = (searchParams.get('q') ?? '').toLowerCase()
            return {product_tags: tags.filter(({value}) => value.toLowerCase().includes(q))}
        }
        if (path === 'products') {
            const [ids, tagIds] = [all('id'), all('tag_id')]
            const found = catalog.filter(
                (product) =>
                    (!ids.length || ids.includes(product.id)) &&
                    (!tagIds.length || product.tags.some(({id}) => tagIds.includes(id)))
            )
            const offset = Number(searchParams.get('offset') ?? 0)
            const limit = Number(searchParams.get('limit') ?? 50)
            return {products: found.slice(offset, offset + limit), count: found.length, offset, limit}
        }
        const product = catalog.find(({id}) => path === `products/${id}`)
        return product && {product: {...product, images: [{id: 'img_1', url: product.thumbnail}]}}
    }

    const server = createServer((request, response) => {
        const body = answer(new URL(request.url!, 'http://localhost'))
        response.writeHead(body ? 200 : 404, {'content-type': 'application/json'})
        response.end(JSON.stringify(body ?? {type: 'not_found'}))
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))

    return {
        url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
        stop: () => new Promise((resolve) => server.close(resolve))
    }
}
