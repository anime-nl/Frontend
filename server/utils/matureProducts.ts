import type {StoreProductTagListResponse} from '@medusajs/types'
import type {H3Event} from 'h3'
import {isMatureTag, MATURE_COOKIE, MATURE_TAG} from '#shared/utils/mature'
import {withTtlCache} from './cache'
import {scanProducts} from './filteredProducts'

// Short, so a figure the shop owner tags disappears from the shop almost at once
const CACHE_TTL_MS = 60 * 1000

/**
 * @param event The incoming H3 event
 * @returns Whether the visitor asked to see mature figures
 */
export const wantsMature = (event: H3Event) => getCookie(event, MATURE_COOKIE) === 'show'

/**
 * Finds every mature figure. Medusa's store API can select products by tag but not leave them out, so lists
 * need the ids. Rejects when Medusa fails: showing everything instead would show the hidden figures.
 * @param event The incoming H3 event
 * @returns The ids of the products with the mature tag
 */
export function fetchMatureIds(event: H3Event): Promise<Set<string>> {
    return withTtlCache('mature-product-ids', CACHE_TTL_MS, async () => {
        const {product_tags: tags} = await medusaFetch<StoreProductTagListResponse>(event, 'product-tags', {
            query: {q: MATURE_TAG.toLowerCase(), fields: 'id,value'}
        })
        const tagIds = tags.filter(({value}) => isMatureTag(value)).map(({id}) => id)
        if (tagIds.length === 0) return new Set<string>()

        const products = await scanProducts(event, {tag_id: tagIds, fields: 'id'})
        return new Set(products.map(({id}) => id))
    })
}
