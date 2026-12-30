/**
 * Shown while Medusa cannot say from which order value shipping is free. The real amount is set on the shipping prices in
 * the Medusa admin and comes from `/api/free-shipping`.
 */
export const DEFAULT_FREE_SHIPPING_FROM = 100

/**
 * @param amount The order value from which shipping is free, in euros
 * @param language The visitor's language, e.g. "nl-NL"
 * @returns The amount, without decimals when it is a whole number, e.g. "€ 100"
 */
export const formatFreeShippingFrom = (amount: number, language: string) =>
    new Intl.NumberFormat(language, {
        style: 'currency',
        currency: 'EUR',
        minimumFractionDigits: Number.isInteger(amount) ? 0 : 2
    }).format(amount)
