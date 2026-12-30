import type {H3Event} from 'h3'
import type {StoreRegion} from '@medusajs/types'

/**
 * @param event The incoming H3 event
 * @returns Every region the shop sells in
 */
async function fetchRegions(event: H3Event): Promise<StoreRegion[]> {
    const {regions} = await medusaFetch<{regions: StoreRegion[]}>(event, 'regions')
    return regions
}

/**
 * @param countryCode The country as two lowercase letters
 * @param regions The regions to look in
 * @returns The region that sells to the country, if any
 */
const findRegionOf = (countryCode: string, regions: StoreRegion[]) =>
    regions.find(({countries}) => countries?.some(({iso_2}) => iso_2 === countryCode))

/**
 * Finds the region whose prices the shop shows: the one that sells to the Netherlands, or else the first one.
 * Medusa's catalog routes choose the same way, so a product costs the same in a list, on its page and in the cart.
 * @param event The incoming H3 event
 * @returns The region's id, or undefined when Medusa has no regions
 */
export async function fetchShopRegionId(event: H3Event): Promise<string | undefined> {
    const regions = await fetchRegions(event)
    return (findRegionOf('nl', regions) ?? regions[0])?.id
}

/**
 * Finds the region that sells to a country.
 * @param event The incoming H3 event
 * @param countryCode The country as two lowercase letters
 * @returns The region's id, or undefined when the shop does not sell there
 */
export async function fetchRegionIdOf(event: H3Event, countryCode: string): Promise<string | undefined> {
    return findRegionOf(countryCode, await fetchRegions(event))?.id
}
