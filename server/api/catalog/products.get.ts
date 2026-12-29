import type {CatalogPage} from '#shared/utils/catalog'
import {categoryFilter} from '#shared/utils/shopSections'
import {fetchCatalog} from '../../utils/catalog'

const FORWARDED = [
    'q',
    'tag',
    'availability',
    'on_sale',
    'min_price',
    'max_price',
    'added_within_days',
    'release_month',
    'sort',
    'limit',
    'offset'
]

/**
 * GET /api/catalog/products - a page of the shop's products. Takes the params of `CatalogQuery`; anything else is ignored.
 * @returns The products, how many match in total, and how many mature figures were left out
 */
export default defineEventHandler((event) => {
    const query = getQuery(event)
    const forwarded = Object.fromEntries(FORWARDED.map((name) => [name, query[name]]))

    return fetchCatalog<CatalogPage>(event, 'products', {...forwarded, ...categoryFilter(query.category)})
})
