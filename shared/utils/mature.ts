/** Shop owners put this product tag on a figure in the Medusa admin to hide it until a visitor asks for mature figures. */
export const MATURE_TAG = 'Mature'

/** Holds "hide" once a visitor chose to keep mature figures hidden. The choice to see them is never saved. */
export const MATURE_COOKIE = 'mature-figures'

/**
 * @param value The value of a Medusa product tag
 * @returns Whether it is the tag for mature figures, whatever its capitals
 */
export const isMatureTag = (value?: string | null) => value?.trim().toLowerCase() === MATURE_TAG.toLowerCase()

/**
 * @param product A product with its tags
 * @returns Whether the product is a mature figure
 */
export const isMature = (product: {tags?: {value?: string | null}[] | null}) =>
    (product.tags ?? []).some(({value}) => isMatureTag(value))
