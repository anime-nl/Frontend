import type {H3Event} from 'h3'
import type {CatalogProduct} from '#shared/utils/catalog'
import {listProductPhotos, type ProductWithPhotos} from '#shared/utils/productPhotos'
import {categoryPaths} from '#shared/utils/shopSections'

const PAGE_SIZE = 100

// Mirrors nuxt.config.ts's i18n.locales: prefix_except_default means nl has no URL prefix.
// The language tag here must match each locale's configured `language`, since @nuxtjs/sitemap
// derives both its per-locale sub-sitemap name and its hreflang value from that tag.
const LOCALES = [
    {prefix: '', languageTag: 'nl-NL'},
    {prefix: '/en', languageTag: 'en-GB'},
    {prefix: '/de', languageTag: 'de-DE'}
] as const

/**
 * @param path A page's path without locale prefix
 * @param details When the page last changed and its photos, if known
 * @returns The page's sitemap entries, one per locale and linked to each other for hreflang
 */
function localizedEntries(path: string, details: {lastmod?: string; images?: {loc: string}[]} = {}) {
    const alternatives = LOCALES.map(({prefix, languageTag}) => ({hreflang: languageTag, href: prefix + path}))
    return LOCALES.map(({prefix, languageTag}) => ({
        loc: prefix + path,
        ...details,
        _sitemap: languageTag,
        alternatives
    }))
}

/**
 * Loads every page of a Medusa list.
 * @param event The incoming H3 event
 * @param path The route of the list
 * @param query What to ask for, besides the page
 * @returns The products of all pages together
 */
async function fetchAll<T>(event: H3Event, path: string, query: Record<string, string>): Promise<T[]> {
    const products: T[] = []
    let count = Infinity
    for (let offset = 0; offset < count; offset += PAGE_SIZE) {
        const page = await medusaFetch<{products: T[]; count: number}>(event, path, {
            query: {...query, limit: PAGE_SIZE, offset}
        })
        products.push(...page.products)
        count = page.count
    }
    return products
}

/**
 * Loads the photos of all products, because the catalog only knows the main one.
 * @param event The incoming H3 event
 * @returns The photos by product id. Empty when they cannot be loaded, so the sitemap still has the main photos
 */
async function fetchPhotos(event: H3Event) {
    try {
        const products = await fetchAll<{id: string} & ProductWithPhotos>(event, 'products', {fields: 'id,images.url'})
        return new Map(products.map(({id, images}) => [id, images]))
    } catch (error) {
        console.error('Could not load the photos for the sitemap:', error)
        return new Map<string, ProductWithPhotos['images']>()
    }
}

/**
 * Lists the pages the sitemap module cannot find by itself: the category pages and every product. Products change
 * with the Medusa catalog, so the module asks for them on demand. Mature figures are never listed, whoever asks.
 * @returns One sitemap entry per page per locale
 */
export default defineSitemapEventHandler(async (event) => {
    const categories = categoryPaths.flatMap((path) => localizedEntries(path))

    try {
        const [products, photos] = await Promise.all([
            fetchAll<CatalogProduct>(event, 'catalog/products', {sort: 'newest'}),
            fetchPhotos(event)
        ])
        const productPages = products.flatMap(({id, updated_at, thumbnail}) => {
            const images = listProductPhotos({thumbnail, images: photos.get(id)}).map((loc) => ({loc}))
            return localizedEntries(`/product/${id}`, {lastmod: updated_at, images})
        })
        return [...categories, ...productPages]
    } catch {
        throw createError({statusCode: 500, statusMessage: 'Could not fetch products'})
    }
})
