import {CATALOG_SORTS, type CatalogQuery, type CatalogSort} from '#shared/utils/catalog'

export const ADDED_WITHIN_DAYS = ['7', '30', '90']

export interface SearchFilters {
    q: string
    /** A section slug or category handle */
    category: string
    tag: string
    minPrice: string
    maxPrice: string
    addedWithinDays: string
    inStock: boolean
    onSale: boolean
    sort: CatalogSort | ''
}

/**
 * @param value A query param, which vue-router gives as a string, an array when repeated, or nothing
 * @returns The first value, or an empty string
 */
export const firstValue = (value: unknown): string => String((Array.isArray(value) ? value[0] : value) ?? '')

/**
 * @param value A price typed in the URL
 * @returns The value if it is a non-negative number, otherwise an empty string
 */
const validPrice = (value: unknown): string => {
    const text = firstValue(value)
    return text !== '' && Number(text) >= 0 && Number.isFinite(Number(text)) ? text : ''
}

/**
 * @param value A sort order in the URL
 * @returns The sort order when it exists, otherwise an empty string
 */
export const validSort = (value: unknown): CatalogSort | '' =>
    CATALOG_SORTS.find((sort) => sort === firstValue(value)) ?? ''

/**
 * Reads the search filters from the URL, so a shared or reloaded link shows the same search.
 * Anything missing or invalid falls back to the unfiltered default.
 * @param query The route's query params
 * @returns The filters the URL describes
 */
export function queryToFilters(query: Record<string, unknown>): SearchFilters {
    const added = firstValue(query.added)

    return {
        q: firstValue(query.q),
        category: firstValue(query.category),
        tag: firstValue(query.tag),
        minPrice: validPrice(query.min_price),
        maxPrice: validPrice(query.max_price),
        addedWithinDays: ADDED_WITHIN_DAYS.includes(added) ? added : '',
        inStock: firstValue(query.in_stock) === 'true',
        onSale: firstValue(query.on_sale) === 'true',
        sort: validSort(query.sort)
    }
}

/**
 * @param filters The search filters
 * @returns The query params that describe them, leaving out everything that is not filtered on
 */
export function filtersToQuery(filters: SearchFilters): Record<string, string> {
    const query = {
        q: filters.q,
        category: filters.category,
        tag: filters.tag,
        min_price: filters.minPrice,
        max_price: filters.maxPrice,
        added: filters.addedWithinDays,
        in_stock: filters.inStock ? 'true' : '',
        on_sale: filters.onSale ? 'true' : '',
        sort: filters.sort
    }
    return Object.fromEntries(Object.entries(query).filter(([, value]) => value !== ''))
}

/**
 * @param filters The search filters
 * @returns The same filters as /api/catalog/products expects them
 */
export const filtersToCatalogQuery = (filters: SearchFilters): CatalogQuery => ({
    q: filters.q || undefined,
    category: filters.category || undefined,
    tag: filters.tag || undefined,
    min_price: filters.minPrice || undefined,
    max_price: filters.maxPrice || undefined,
    added_within_days: filters.addedWithinDays || undefined,
    availability: filters.inStock ? 'in_stock' : undefined,
    on_sale: filters.onSale || undefined,
    sort: filters.sort || undefined
})
