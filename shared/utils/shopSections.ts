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
    /** Whether the section has its own page and menu entry, instead of only being a search filter */
    inMenu: boolean
    children: ShopCategory[]
}

const category = (slug: string, handle = slug): ShopCategory => ({slug, category: handle})

/** How the shop is divided. Names are translated under `sections` in the locale files. */
export const shopSections: ShopSection[] = [
    {
        slug: 'tcg',
        type: 'TCG',
        inMenu: true,
        children: [category('singles'), category('packs'), category('boosters')]
    },
    {
        slug: 'figures',
        type: 'Figures',
        inMenu: true,
        children: [
            category('prize-figures'),
            category('scale-figures'),
            category('noodle-stoppers'),
            category('nendoroids'),
            category('action-figures'),
            category('chibi-figures'),
            category('pop-up-parade')
        ]
    },
    {slug: 'plush', type: 'Plushies', inMenu: true, children: []},
    {
        slug: 'keychains',
        type: 'Keychains',
        inMenu: true,
        children: [category('acrylic', 'acrylic-keychains'), category('metal', 'metal-keychains')]
    },
    {slug: 'misc', type: 'Misc', inMenu: false, children: []}
]

/**
 * @param slug The section's part of the URL
 * @returns The section with its own page, or undefined when there is none
 */
export const findSectionPage = (slug: unknown): ShopSection | undefined =>
    shopSections.find((section) => section.inMenu && section.slug === slug)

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
export const categoryPaths: string[] = shopSections
    .filter(({inMenu}) => inMenu)
    .flatMap(({slug, children}) => [`/products/${slug}`, ...children.map((child) => `/products/${slug}/${child.slug}`)])
