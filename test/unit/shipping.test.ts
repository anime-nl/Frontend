import {describe, expect, it} from 'vitest'
import {formatFreeShippingFrom} from '../../shared/utils/shipping'

describe('formatFreeShippingFrom', () => {
    it.each([
        ['nl-NL', '€ 100'],
        ['en-GB', '€100'],
        ['de-DE', '100 €']
    ])('writes the amount without decimals in %s', (language, expected) => {
        expect(formatFreeShippingFrom(language).replaceAll('\u00A0', ' ')).toBe(expected)
    })
})
