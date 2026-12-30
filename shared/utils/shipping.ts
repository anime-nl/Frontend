/** Order value (items with VAT, after discounts) from which Medusa makes shipping free. See its src/utils/free-shipping.ts. */
export const FREE_SHIPPING_FROM = 100

/**
 * @param language The visitor's language, e.g. "nl-NL"
 * @returns The order value from which shipping is free, without decimals, e.g. "€ 100"
 */
export const formatFreeShippingFrom = (language: string) =>
    new Intl.NumberFormat(language, {style: 'currency', currency: 'EUR', maximumFractionDigits: 0}).format(
        FREE_SHIPPING_FROM
    )
