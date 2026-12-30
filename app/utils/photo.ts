/**
 * Figures come as portrait photos that can fill a square frame. Boxes, plushies and keychains would lose their edges.
 * @param productType Value of the Medusa product type
 * @returns The classes that fit a product's photo in its frame
 */
export const photoFit = (productType: string | null | undefined) =>
    productType === 'Figures' ? 'object-cover object-[50%_12%]' : 'object-contain'
