import {describe, expect, it} from 'vitest'
import {describeSafety} from '#shared/utils/productSafety'

const safety = (heo_safety: object) => describeSafety({heo_safety})

describe('describeSafety', () => {
    it('is null when the product has no safety information', () => {
        expect(describeSafety(null)).toBeNull()
        expect(describeSafety({other: 1})).toBeNull()
        expect(safety({labels: [], manufacturers: [], distributors: []})).toBeNull()
    })

    it('recognises the warnings the shop can translate', () => {
        const labels = [
            {type: 'AGE_RATING', text: '14+', value: '14'},
            {type: 'NO_TOY', text: 'This is not a toy', value: '1'},
            {type: 'SMALL_PARTS', text: 'WARNING! Choking Hazard. Small parts', value: '1'},
            {type: 'SMALL_PARTS', text: 'Not suitable for children under 36 months', value: '1'}
        ]
        expect(safety({labels})?.warnings.map(({key, params}) => [key, params])).toEqual([
            ['age', {age: '14'}],
            ['noToy', {}],
            ['smallParts', {}],
            ['under36Months', {}]
        ])
    })

    it('keeps an unknown warning as the wholesaler wrote it', () => {
        expect(safety({labels: [{type: 'MAGNETS', text: 'Contains magnets'}]})?.warnings).toEqual([
            {key: null, params: {}, text: 'Contains magnets'}
        ])
    })

    it('leaves out marks that say nothing to a customer', () => {
        expect(
            safety({
                labels: [
                    {type: 'USK', text: 'USK'},
                    {type: 'CE', text: 'CE'}
                ]
            })
        ).toBeNull()
    })

    it('writes companies on one line without empty address lines or double commas', () => {
        const company = {company: 'Taito', addressLine1: 'Shinjuku 6,', addressLine2: '', countryCode: 'JP'}
        expect(safety({manufacturers: [company], distributors: [{}]})).toMatchObject({
            manufacturers: ['Taito, Shinjuku 6, JP'],
            distributors: []
        })
    })
})
