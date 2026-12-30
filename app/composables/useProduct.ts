import type {StoreProduct} from '@medusajs/types'

interface ProductResponse {
    /** Null when the product is a mature figure and the visitor did not ask to see those */
    product: StoreProduct | null
    mature_hidden?: boolean
    region_id?: string
    sales_channel_id?: string
}

/**
 * Fetches a single product by id, with its calculated price for the store's default region.
 * @param id A getter for the product id, so the fetch re-keys if the route param changes
 * @returns Async data wrapping the product response
 */
export function useProduct(id: () => string) {
    const {matureQuery} = useMatureChoice()
    return useFetch<ProductResponse>(() => `/api/products/${id()}`, {key: () => `product-${id()}`, query: matureQuery})
}
