import {describe, expect, it} from 'vitest'
import {categoryFilter, categoryPaths, findSectionPage, shopSections} from '#shared/utils/shopSections'
import de from '../../i18n/locales/de.json'
import en from '../../i18n/locales/en.json'
import nl from '../../i18n/locales/nl.json'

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

    it('has no page for an unknown section', () => {
        expect(findSectionPage('unknown')).toBeUndefined()
    })
})

describe('categoryPaths', () => {
    it('lists sections and their categories', () => {
        expect(categoryPaths).toContain('/products/tcg')
        expect(categoryPaths).toContain('/products/keychains/acrylic')
        expect(categoryPaths).toContain('/products/misc')
        expect(categoryPaths).toContain('/products/misc/music-boxes')
    })

    it('has no two pages with the same address', () => {
        expect(new Set(categoryPaths).size).toBe(categoryPaths.length)
    })
})

describe.each(Object.entries({nl, en, de}))('texts in %s', (_, texts) => {
    it('describes every section', () => {
        const sections: Record<string, object> = texts.sections
        for (const {slug} of shopSections) {
            expect(sections[slug], slug).toEqual({
                name: expect.any(String),
                all: expect.any(String),
                description: expect.any(String),
                tile: expect.any(String)
            })
        }
    })

    it('describes exactly the categories that the shop has', () => {
        const handles = shopSections.flatMap(({children}) => children.map(({category}) => category))
        expect(Object.keys(texts.categories).sort()).toEqual(handles.sort())
    })
})
