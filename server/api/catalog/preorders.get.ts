import type {PreorderMonths} from '#shared/utils/catalog'
import {fetchCatalog} from '../../utils/catalog'

/**
 * GET /api/catalog/preorders - the pre-orders per release month, soonest first. `months` and `limit` (products per
 * month) keep the answer small.
 * @returns The months with their first products, and how many mature figures were left out
 */
export default defineEventHandler((event) => {
    const {months, limit} = getQuery(event)
    return fetchCatalog<PreorderMonths>(event, 'preorders', {months, limit})
})
