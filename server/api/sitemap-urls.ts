import type {CatalogPage} from '#shared/utils/catalog'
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
 * @param lastmod When the page last changed, if known
 * @returns The page's sitemap entries, one per locale and linked to each other for hreflang
 */
function localizedEntries(path: string, lastmod?: string) {
    const alternatives = LOCALES.map(({prefix, languageTag}) => ({hreflang: languageTag, href: prefix + path}))
    return LOCALES.map(({prefix, languageTag}) => ({
        loc: prefix + path,
        lastmod,
        _sitemap: languageTag,
        alternatives
    }))
}

/**
 * Lists the pages the sitemap module cannot find by itself: the category pages and every product. Products change
 * with the Medusa catalog, so the module asks for them on demand. Mature figures are never listed, whoever asks.
 * @returns One sitemap entry per page per locale
 */
export default defineSitemapEventHandler(async (event) => {
    const urls = categoryPaths.flatMap((path) => localizedEntries(path))
    let count = Infinity

    try {
        for (let offset = 0; offset < count; offset += PAGE_SIZE) {
            const page = await medusaFetch<CatalogPage>(event, 'catalog/products', {
                query: {limit: PAGE_SIZE, offset, sort: 'newest'}
            })
            urls.push(...page.products.flatMap(({id, updated_at}) => localizedEntries(`/product/${id}`, updated_at)))
            count = page.count
        }
    } catch {
        throw createError({statusCode: 500, statusMessage: 'Could not fetch products'})
    }

    return urls
})
