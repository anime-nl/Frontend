import type {StoreProduct, StoreRegion} from '@medusajs/types'
import {isMature} from '#shared/utils/mature'
import {wantsMature} from '../../utils/matureProducts'

const PRODUCT_FIELDS = [
    '+metadata',
    '+variants.inventory_quantity',
    '*variants.calculated_price',
    '*variants.options',
    '*options',
    '*options.values',
    '*images',
    '*collection',
    '*categories',
    '*tags',
    '*type'
].join(',')

/**
 * GET /api/products/:id - a single product with its calculated price for a region.
 * @returns The product plus the region and sales channel id the price was calculated for. For a mature figure the
 * visitor did not ask for, only that it is hidden
 */
export default defineEventHandler(async (event) => {
    const config = useRuntimeConfig(event)
    const id = getRouterParam(event, 'id')
    const salesChannelId = config.medusaSalesChannelId || undefined

    if (!id) {
        throw createError({statusCode: 400, statusMessage: 'Missing product id'})
    }

    let regionId = getQuery(event).region_id as string | undefined

    if (!regionId) {
        const {regions} = await medusaFetch<{regions: StoreRegion[]}>(event, 'regions').catch(() => ({regions: []}))
        regionId = regions[0]?.id
    }

    try {
        const {product} = await medusaFetch<{product: StoreProduct}>(event, `products/${id}`, {
            query: {
                fields: PRODUCT_FIELDS,
                region_id: regionId,
                sales_channel_id: salesChannelId
            }
        })

        if (isMature(product) && !wantsMature(event)) return {product: null, mature_hidden: true}

        return {product, region_id: regionId, sales_channel_id: salesChannelId}
    } catch (error) {
        const {statusCode, response} = error as {statusCode?: number; response?: {status?: number}}
        if (statusCode === 404 || response?.status === 404) {
            throw createError({statusCode: 404, statusMessage: 'Product not found'})
        }
        throw createError({statusCode: 500, statusMessage: 'Could not fetch product'})
    }
})
