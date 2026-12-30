import type {RelatedProducts} from '#shared/utils/catalog'
import {fetchCatalog} from '../../../utils/catalog'

const RELATED_COUNT = 4

/**
 * GET /api/catalog/related/:id - products to show below another one.
 * @returns Products of the same series, or of the same type when there are none
 */
export default defineEventHandler((event) => {
    const id = encodeURIComponent(getRouterParam(event, 'id') ?? '')
    return fetchCatalog<RelatedProducts>(event, `products/${id}/related`, {limit: RELATED_COUNT})
})
