export interface SafetyWarning {
    /** Translation key under `product.safety`, or null for a warning we have no translation for */
    key: 'age' | 'noToy' | 'smallParts' | 'under36Months' | null
    params: Record<string, string>
    /** The warning as the wholesaler wrote it */
    text: string
}

export interface ProductSafety {
    warnings: SafetyWarning[]
    manufacturers: string[]
    distributors: string[]
}

interface SafetyLabel {
    type?: string
    text?: string
    value?: string
}

interface SafetyCompany {
    company?: string
    addressLine1?: string
    addressLine2?: string
    addressLine3?: string
    countryCode?: string
}

/** Marks without a message for the customer. */
const MARKS = ['USK', 'CE']

/**
 * @param label A label from the wholesaler's safety data
 * @returns The warning, with a translation key when the shop knows it
 */
function toWarning({type, text = '', value = ''}: SafetyLabel): SafetyWarning {
    if (type === 'AGE_RATING' && value) return {key: 'age', params: {age: value}, text}
    if (type === 'NO_TOY') return {key: 'noToy', params: {}, text}
    if (type === 'SMALL_PARTS') {
        return {key: text.includes('36 months') ? 'under36Months' : 'smallParts', params: {}, text}
    }
    return {key: null, params: {}, text}
}

/**
 * @param company A manufacturer or distributor from the wholesaler's safety data
 * @returns Its name and address on one line
 */
const toAddress = ({company, addressLine1, addressLine2, addressLine3, countryCode}: SafetyCompany): string =>
    [company, addressLine1, addressLine2, addressLine3, countryCode]
        .map((part) => part?.trim().replace(/,+$/, ''))
        .filter(Boolean)
        .join(', ')

/**
 * Reads the safety information EU law wants on the product page. The heo import stores it as metadata.
 * @param metadata The product's metadata
 * @returns The warnings and companies to show, or null when the product has none
 */
export function describeSafety(metadata?: Record<string, unknown> | null): ProductSafety | null {
    const safety = metadata?.heo_safety as
        {labels?: SafetyLabel[]; manufacturers?: SafetyCompany[]; distributors?: SafetyCompany[]} | undefined
    if (!safety) return null

    const result = {
        warnings: (safety.labels ?? [])
            .filter(({type, text}) => text && !MARKS.includes(type ?? ''))
            .map((label) => toWarning(label)),
        manufacturers: (safety.manufacturers ?? []).map(toAddress).filter(Boolean),
        distributors: (safety.distributors ?? []).map(toAddress).filter(Boolean)
    }
    return Object.values(result).some((list) => list.length > 0) ? result : null
}
