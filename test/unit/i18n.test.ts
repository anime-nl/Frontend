import {globSync, readFileSync} from 'node:fs'
import {describe, expect, it, vi} from 'vitest'
import de from '../../i18n/locales/de.json'
import en from '../../i18n/locales/en.json'
import nl from '../../i18n/locales/nl.json'
import {DEFAULT_LOCALE, SUPPORTED_LOCALES, isSupportedLocale, translate} from '../../shared/utils/i18n'

describe('isSupportedLocale', () => {
    it('accepts every configured locale code', () => {
        for (const locale of SUPPORTED_LOCALES) {
            expect(isSupportedLocale(locale)).toBe(true)
        }
    })

    it('rejects a locale code that is not configured', () => {
        expect(isSupportedLocale('fr')).toBe(false)
    })

    it('rejects non-string values', () => {
        expect(isSupportedLocale(undefined)).toBe(false)
        expect(isSupportedLocale(null)).toBe(false)
        expect(isSupportedLocale(42)).toBe(false)
    })
})

describe('translate', () => {
    it('looks up a nested key in the requested locale', () => {
        expect(translate('nl', 'nav.cart')).toBe('Mandje')
        expect(translate('en', 'nav.cart')).toBe('Cart')
    })

    it('substitutes named params into the template', () => {
        expect(translate('nl', 'order.title', {number: '12'})).toBe('Bestelling #12')
        expect(translate('en', 'order.title', {number: '12'})).toBe('Order #12')
    })

    it('leaves an unmatched placeholder untouched when its param is missing', () => {
        expect(translate('nl', 'order.title')).toBe('Bestelling #{number}')
    })

    it('throws when the key exists in no catalog', () => {
        expect(() => translate('nl', 'nothing.here')).toThrow('Missing translation key: nothing.here')
    })

    it('falls back to the default locale when the key is missing from the requested locale', async () => {
        vi.resetModules()
        vi.doMock('../../i18n/locales/en.json', () => ({default: {}}))

        const {translate: translateWithMock} = await import('../../shared/utils/i18n')

        expect(translateWithMock('en', 'nav.cart')).toBe('Mandje')

        vi.doUnmock('../../i18n/locales/en.json')
        vi.resetModules()
    })
})

describe('locale catalogs', () => {
    const catalogs = {nl, en, de}

    /**
     * @param catalog A catalog, or a part of one
     * @returns The path of every text in it, with the params the text uses
     */
    const textPaths = (catalog: object, prefix = ''): string[] =>
        Object.entries(catalog).flatMap(([key, value]) =>
            typeof value === 'object'
                ? textPaths(value, `${prefix}${key}.`)
                : [`${prefix}${key} ${[...new Set(String(value).match(/\{\w+\}/g))].sort().join(' ')}`]
        )

    it.each(['en', 'de'] as const)('has the same texts and params in %s as in Dutch', (locale) => {
        expect(textPaths(catalogs[locale]).sort()).toEqual(textPaths(nl).sort())
    })

    it('has no texts that nothing uses', () => {
        const source = ['app', 'server', 'shared']
            .flatMap((folder) => globSync(`${folder}/**/*.{ts,vue}`))
            .map((file) => readFileSync(file, 'utf8'))
            .join('\n')
        // `support.topics.${slug}.title` in the code uses every text with something else in that place
        const builtKeys = [...source.matchAll(/`(\w+\.[\w.]*\$\{[^`]*)`/g)].map(
            ([, key]) => new RegExp(`^${key!.replaceAll('.', '\\.').replace(/\$\{[^}]*\}/g, '.+')}$`)
        )
        const keys = textPaths(nl).map((path) => path.split(' ')[0]!)

        expect(keys.filter((key) => !source.includes(key) && !builtKeys.some((built) => built.test(key)))).toEqual([])
    })
})

describe('DEFAULT_LOCALE', () => {
    it('is one of the supported locales', () => {
        expect(SUPPORTED_LOCALES).toContain(DEFAULT_LOCALE)
    })
})
