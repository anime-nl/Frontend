import {describe, expect, it} from 'vitest'
import {categoryFilter, categoryPaths, findSectionPage} from '#shared/utils/shopSections'

describe('categoryFilter', () => {
    it('turns a section into its product type', () => {
        expect(categoryFilter('plush')).toEqual({type: 'Plushies'})
        expect(categoryFilter('misc')).toEqual({type: 'Misc'})
    })

    it('turns a category handle into a category', () => {
        expect(categoryFilter('acrylic-keychains')).toEqual({category: 'acrylic-keychains'})
    })

    it.each([undefined, '', 'acrylic', 'unknown', ['figures']])('is null for %j', (key) => {
        expect(categoryFilter(key)).toBeNull()
    })
})

describe('findSectionPage', () => {
    it('finds a section by its slug', () => {
        expect(findSectionPage('keychains')?.type).toBe('Keychains')
    })

    it('has no page for a section that is only a search filter', () => {
        expect(findSectionPage('misc')).toBeUndefined()
        expect(findSectionPage('unknown')).toBeUndefined()
    })
})

describe('categoryPaths', () => {
    it('lists sections and their categories, but no search-only section', () => {
        expect(categoryPaths).toContain('/products/tcg')
        expect(categoryPaths).toContain('/products/keychains/acrylic')
        expect(categoryPaths).not.toContain('/products/misc')
    })
})
