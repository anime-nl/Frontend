import {describe, expect, it} from 'vitest'
import {
    filtersToCatalogQuery,
    filtersToQuery,
    firstValue,
    queryToFilters,
    validSort,
    type SearchFilters
} from '../../app/utils/search'

const noFilters: SearchFilters = queryToFilters({})
const everyFilter: SearchFilters = {
    q: 'goku',
    category: 'tcg',
    tag: 'Dragon Ball',
    minPrice: '5',
    maxPrice: '20.5',
    addedWithinDays: '30',
    inStock: true,
    onSale: true,
    sort: 'price_asc'
}

describe('firstValue', () => {
    it('gives the first of a repeated param, and nothing for a missing one', () => {
        expect(firstValue(['a', 'b'])).toBe('a')
        expect(firstValue(undefined)).toBe('')
    })
})

describe('validSort', () => {
    it('accepts an existing sort order only', () => {
        expect(validSort('newest')).toBe('newest')
        expect(validSort('random')).toBe('')
    })
})

describe('filtersToQuery', () => {
    it('is empty for an unfiltered search', () => {
        expect(filtersToQuery(noFilters)).toEqual({})
    })

    it('writes every set filter', () => {
        expect(filtersToQuery(everyFilter)).toEqual({
            q: 'goku',
            category: 'tcg',
            tag: 'Dragon Ball',
            min_price: '5',
            max_price: '20.5',
            added: '30',
            in_stock: 'true',
            on_sale: 'true',
            sort: 'price_asc'
        })
    })

    it('keeps a price of zero', () => {
        expect(filtersToQuery({...noFilters, minPrice: '0'})).toEqual({min_price: '0'})
    })
})

describe('queryToFilters', () => {
    it('reads what filtersToQuery wrote', () => {
        expect(queryToFilters(filtersToQuery(everyFilter))).toEqual(everyFilter)
    })

    it('ignores invalid prices, periods and sorts', () => {
        expect(queryToFilters({min_price: 'abc', max_price: '-1', added: '5', sort: 'random'})).toEqual(noFilters)
    })
})

describe('filtersToCatalogQuery', () => {
    it('asks for nothing special without filters', () => {
        expect(Object.values(filtersToCatalogQuery(noFilters)).filter((value) => value !== undefined)).toEqual([])
    })

    it('names the filters the way the catalog does', () => {
        expect(filtersToCatalogQuery(everyFilter)).toEqual({
            q: 'goku',
            category: 'tcg',
            tag: 'Dragon Ball',
            min_price: '5',
            max_price: '20.5',
            added_within_days: '30',
            availability: 'in_stock',
            on_sale: true,
            sort: 'price_asc'
        })
    })
})
