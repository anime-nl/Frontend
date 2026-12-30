import type {Series} from '#shared/utils/catalog'
import {fetchCatalog} from '../../utils/catalog'

/**
 * GET /api/catalog/series - every series the shop sells, the one with the most products first.
 * @returns The series with their number of products
 */
export default defineEventHandler((event) => fetchCatalog<{series: Series[]}>(event, 'series'))
