/** The answers of Medusa's /store/catalog routes, see medusa/src/utils/catalog/types.ts. */
export type Availability = 'in_stock' | 'preorder' | 'backorder' | 'sold_out'

export interface CatalogProduct {
    id: string
    title: string
    subtitle: string | null
    thumbnail: string | null
    /** Medusa product type, e.g. "Figures" */
    type: string | null
    series: string | null
    price: number | null
    original_price: number | null
    currency_code: string
    availability: Availability
    /** Units left, or null when the product is not in stock or its stock is not counted */
    stock: number | null
    /** YYYY-MM-DD, only for a pre-order */
    release_date: string | null
    /** The variant to add to the cart straight from a list, null when the customer has to choose or cannot order */
    variant_id: string | null
    updated_at: string
}

export interface CatalogPage {
    products: CatalogProduct[]
    count: number
    /** How many mature figures match but were left out */
    hidden_mature: number
}

export interface PreorderMonth {
    /** YYYY-MM */
    month: string
    count: number
    products: CatalogProduct[]
}

export interface PreorderMonths {
    months: PreorderMonth[]
    hidden_mature: number
}

export interface Series {
    name: string
    count: number
}

export interface RelatedProducts {
    /** Null when the products only share the type */
    series: string | null
    products: CatalogProduct[]
}

export const CATALOG_SORTS = ['newest', 'title', 'price_asc', 'price_desc'] as const
export type CatalogSort = (typeof CATALOG_SORTS)[number]

/** The query params of /api/catalog/products. */
export interface CatalogQuery {
    q?: string
    /** A section slug or category handle, see shopSections */
    category?: string
    tag?: string
    availability?: 'in_stock' | 'preorder'
    on_sale?: boolean
    min_price?: string
    max_price?: string
    added_within_days?: string
    release_month?: string
    sort?: CatalogSort
    limit?: number
    offset?: number
}
