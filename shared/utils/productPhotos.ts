/** The fields of a product that hold its photos. */
export interface ProductWithPhotos {
    thumbnail?: string | null
    images?: {url: string}[] | null
}

/**
 * Lists the photos a product page shows, which are also the ones in the sitemap.
 * @param product The product
 * @returns The addresses of its photos. Only the main photo for a product without others, empty when it has none
 */
export function listProductPhotos({thumbnail, images}: ProductWithPhotos): string[] {
    if (images?.length) return images.map(({url}) => url)
    return thumbnail ? [thumbnail] : []
}
