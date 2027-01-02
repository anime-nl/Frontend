export interface ShopCategory {
    /** Last part of the page's URL, e.g. "acrylic" in /products/keychains/acrylic */
    slug: string
    /** Handle of the Medusa category */
    category: string
}

export interface ShopSection {
    /** Last part of the page's URL, e.g. "plush" in /products/plush */
    slug: string
    /** Value of the Medusa product type; production has no top-level categories */
    type: string
    children: ShopCategory[]
}

const category = (slug: string, handle = slug): ShopCategory => ({slug, category: handle})

/** How the shop is divided. Names are translated under `sections` in the locale files. */
export const shopSections: ShopSection[] = [
    {slug: 'tcg', type: 'TCG', children: [category('boosters'), category('accessories', 'tcg-accessories')]},
    {
        slug: 'figures',
        type: 'Figures',
        children: [
            category('prize-figures'),
            category('scale-figures'),
            category('non-scale-figures'),
            category('nendoroids'),
            category('pop-up-parade'),
            category('action-figures'),
            category('chibi-figures'),
            category('funko-pop'),
            category('model-kits'),
            category('noodle-stoppers'),
            category('blind-boxes'),
            category('acrylic-stands'),
            category('figure-accessories')
        ]
    },
    {slug: 'plush', type: 'Plushies', children: []},
    {
        slug: 'keychains',
        type: 'Keychains',
        children: [
            category('acrylic', 'acrylic-keychains'),
            category('metal', 'metal-keychains'),
            category('plush', 'plush-keychains'),
            category('mascot', 'mascot-keychains')
        ]
    },
    {
        slug: 'misc',
        type: 'Misc',
        children: [
            category('mugs'),
            category('clothing'),
            category('bags-accessories'),
            category('home-textiles'),
            category('home-decoration'),
            category('pins-magnets'),
            category('posters-wallscrolls'),
            category('desk-stationery'),
            category('music-boxes'),
            category('puzzles-games'),
            category('model-vehicles'),
            category('replicas-props')
        ]
    }
]

/**
 * @param slug The section's part of the URL
 * @returns The section with its own page, or undefined when there is none
 */
export const findSectionPage = (slug: unknown): ShopSection | undefined =>
    shopSections.find((section) => section.slug === slug)

/**
 * Turns the `category` param of a search into the matching Medusa filter.
 * @param key A section slug such as "figures", or a category handle such as "nendoroids"
 * @returns The product type or category handle to filter on, or null for an unknown key
 */
export function categoryFilter(key: unknown): {type: string} | {category: string} | null {
    const section = shopSections.find(({slug}) => slug === key)
    if (section) return {type: section.type}

    const child = shopSections.flatMap(({children}) => children).find((candidate) => candidate.category === key)
    return child ? {category: child.category} : null
}

/** Every category page of the shop, without locale prefix. */
export const categoryPaths: string[] = shopSections.flatMap(({slug, children}) => [
    `/products/${slug}`,
    ...children.map((child) => `/products/${slug}/${child.slug}`)
])
