import type {H3Event} from 'h3'
import type {StoreRegion} from '@medusajs/types'

/**
 * Finds the region whose prices the shop shows: the one that sells to the Netherlands, or else the first one.
 * Medusa's catalog routes choose the same way, so a product costs the same in a list, on its page and in the cart.
 * @param event The incoming H3 event
 * @returns The region's id, or undefined when Medusa has no regions
 */
export async function fetchShopRegionId(event: H3Event): Promise<string | undefined> {
    const {regions} = await medusaFetch<{regions: StoreRegion[]}>(event, 'regions')
    const dutch = regions.find(({countries}) => countries?.some(({iso_2}) => iso_2 === 'nl'))
    return (dutch ?? regions[0])?.id
}
