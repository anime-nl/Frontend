import type {StoreProductListResponse} from '@medusajs/types'
import {needsFullScan, parseProductFilters, type ProductSort} from '#shared/utils/productFilters'
import {fetchFilteredProducts} from '../utils/filteredProducts'
import {fetchMatureIds, wantsMature} from '../utils/matureProducts'

const DEFAULT_PAGE_SIZE = 100
// Medusa leaves metadata out of product lists unless asked; it holds the pre-order release date
const METADATA_FIELD = '+metadata'
const STOCK_FIELDS = '+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder'
const MEDUSA_ORDER: Partial<Record<ProductSort, string>> = {newest: '-created_at', title: 'title'}
const OUR_PARAMS = ['min_price', 'max_price', 'in_stock', 'on_sale', 'sort']

/**
 * GET /api/products - lists products. Query params are forwarded to Medusa, except `min_price`, `max_price`,
 * `in_stock`, `on_sale` and `sort=price_asc|price_desc`, which Medusa cannot do and which are handled here.
 * Leaves out mature figures until the visitor asked for them.
 * @returns The Medusa product list (a page of the filtered list, with the filtered total as count). `hidden_mature` is
 * how many mature figures were left out of the whole list
 */
export default defineEventHandler(async (event) => {
    try {
        const query = getQuery(event)
        const {filters, sort} = parseProductFilters(query)
        const medusaQuery = Object.fromEntries(Object.entries(query).filter(([key]) => !OUR_PARAMS.includes(key)))
        const order = sort && MEDUSA_ORDER[sort]
        if (order) medusaQuery.order = order

        const {limit, offset, fields: requestedFields, ...catalogQuery} = medusaQuery
        const fields = [requestedFields, METADATA_FIELD].filter(Boolean).join(',')

        const hiddenIds = wantsMature(event) ? new Set<string>() : await fetchMatureIds(event)

        if (!needsFullScan(filters, sort) && hiddenIds.size === 0) {
            return await medusaFetch<StoreProductListResponse>(event, 'products', {query: {...medusaQuery, fields}})
        }

        return await fetchFilteredProducts(event, {
            filters,
            sort,
            query: catalogQuery,
            fields: `${fields},${STOCK_FIELDS}`,
            limit: Number(limit) || DEFAULT_PAGE_SIZE,
            offset: Number(offset) || 0,
            hiddenIds
        })
    } catch {
        throw createError({statusCode: 500, statusMessage: 'Could not fetch products'})
    }
})
