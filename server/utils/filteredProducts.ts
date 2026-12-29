import type {StoreProduct, StoreProductListResponse} from '@medusajs/types'
import type {H3Event} from 'h3'
import {matchesProductFilters, sortByPrice, type ProductFilters, type ProductSort} from '#shared/utils/productFilters'

type MedusaQuery = Record<string, unknown>

export interface ProductPageRequest {
    filters: ProductFilters
    sort?: ProductSort
    /** Medusa query params that narrow the catalog (q, category_id, region_id, ...), without fields, limit and offset */
    query: MedusaQuery
    /** Fields the returned products need */
    fields: string
    limit: number
    offset: number
    /** Products to leave out of the list */
    hiddenIds: ReadonlySet<string>
}

const SCAN_PAGE_SIZE = 1000
// Ids go in the URL, and Node refuses a request with more than 16 KB of headers
const IDS_PER_REQUEST = 100
const ID_FIELDS = ['id', 'variants.id']
const PRICE_FIELDS = ['variants.calculated_price.calculated_amount', 'variants.calculated_price.original_amount']
const STOCK_FIELDS = ['variants.inventory_quantity', 'variants.manage_inventory', 'variants.allow_backorder']

/** @returns Whether products have to be sorted by price */
const isPriceSort = (sort?: ProductSort) => sort === 'price_asc' || sort === 'price_desc'

/**
 * Looking up stock takes Medusa about as long as everything else in a scan, so it is only asked for when needed.
 * @param filters The active filters
 * @param sort The chosen sort order
 * @returns The fewest Medusa fields that can answer these filters
 */
function scanFields({minPrice, maxPrice, onSale, inStock}: ProductFilters, sort?: ProductSort): string {
    const needsPrice = minPrice !== undefined || maxPrice !== undefined || onSale || isPriceSort(sort)
    return [...ID_FIELDS, ...(needsPrice ? PRICE_FIELDS : []), ...(inStock ? STOCK_FIELDS : [])].join(',')
}

/**
 * Fetches every product that matches a Medusa query.
 * @param event The incoming H3 event
 * @param query Medusa query params, without limit and offset
 * @returns All matching products
 */
export async function scanProducts(event: H3Event, query: MedusaQuery): Promise<StoreProduct[]> {
    const products: StoreProduct[] = []
    let count = Infinity

    while (products.length < count) {
        const page = await medusaFetch<StoreProductListResponse>(event, 'products', {
            query: {...query, limit: SCAN_PAGE_SIZE, offset: products.length}
        })
        if (page.products.length === 0) break
        products.push(...page.products)
        count = page.count
    }

    return products
}

/**
 * Fetches products by id.
 * @param event The incoming H3 event
 * @param query Medusa query params, including the fields to return
 * @param ids The products to fetch
 * @returns The products in the order of the ids, without the ones that no longer exist
 */
async function fetchProductsByIds(event: H3Event, query: MedusaQuery, ids: string[]): Promise<StoreProduct[]> {
    const chunks = Array.from({length: Math.ceil(ids.length / IDS_PER_REQUEST)}, (_, i) =>
        ids.slice(i * IDS_PER_REQUEST, (i + 1) * IDS_PER_REQUEST)
    )
    const responses = await Promise.all(
        chunks.map((id) =>
            medusaFetch<StoreProductListResponse>(event, 'products', {
                query: {...query, id, limit: id.length, offset: 0}
            })
        )
    )
    const productsById = new Map(responses.flatMap(({products}) => products).map((product) => [product.id, product]))

    return ids.flatMap((id) => productsById.get(id) ?? [])
}

/**
 * Filters and sorts products on price and stock and leaves out hidden ones, which Medusa's store API cannot do.
 * Reads only the prices and stock of the whole catalog, then the full data of just the products on the requested page.
 * @param event The incoming H3 event
 * @param request The filters, sort order and page to return
 * @returns One page of the matching products, with the number of matches as count and how many more are hidden
 */
export async function fetchFilteredProducts(event: H3Event, request: ProductPageRequest) {
    const {filters, sort, query, fields, limit, offset, hiddenIds} = request
    const scanned = await scanProducts(event, {...query, fields: scanFields(filters, sort)})
    const matching = scanned.filter((product) => matchesProductFilters(product, filters))
    const visible = matching.filter(({id}) => !hiddenIds.has(id))
    const sorted = isPriceSort(sort) ? sortByPrice(visible, sort === 'price_asc' ? 'asc' : 'desc') : visible
    const pageIds = sorted.slice(offset, offset + limit).map(({id}) => id)
    const products = await fetchProductsByIds(event, {...query, fields}, pageIds)

    return {products, count: sorted.length, offset, limit, hidden_mature: matching.length - visible.length}
}
