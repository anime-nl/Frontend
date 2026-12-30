import type {CatalogProduct} from '../../shared/utils/catalog'

/**
 * @param changes What is different about this product
 * @returns A product in stock, as the catalog lists it
 */
export const catalogProduct = (changes: Partial<CatalogProduct> = {}): CatalogProduct => ({
    id: 'prod_1',
    title: 'Pocket Plush Asuka',
    subtitle: null,
    thumbnail: 'https://img.test/asuka.jpg',
    type: 'Plushies',
    series: 'Neon Genesis Evangelion',
    price: 13.99,
    original_price: 13.99,
    currency_code: 'eur',
    availability: 'in_stock',
    stock: 3,
    release_date: null,
    variant_id: 'variant_1',
    updated_at: '2026-12-01T00:00:00.000Z',
    ...changes
})
