import {afterAll, describe, expect, it} from 'vitest'
import {$fetch, fetch, setup} from '@nuxt/test-utils/e2e'
import {startFakeMedusa} from '../helpers/fakeMedusa'

const medusa = await startFakeMedusa([
    {id: 'prod_plain', title: 'Plain Figure', thumbnail: 'https://img.test/plain.jpg', tags: []},
    {
        id: 'prod_mature',
        title: 'Secret Figure',
        thumbnail: 'https://img.test/secret.jpg',
        tags: [{id: 'ptag_mature', value: 'Mature'}]
    }
])
afterAll(() => medusa.stop())

await setup({server: true, env: {NUXT_MEDUSA_SERVER_URL: medusa.url, NUXT_MEDUSA_PUBLISHABLE_KEY: 'pk_test'}})

const LEAK = /Secret Figure|secret\.jpg/

describe('a visitor who did not ask for mature figures', () => {
    it.each(['/', '/products/figures'])('gets a page without them on %s', async (path) => {
        const html = await $fetch<string>(path)

        expect(html).toContain('Plain Figure')
        expect(html).not.toMatch(LEAK)
    })

    it('is asked about them above the figures', async () => {
        expect(await $fetch<string>('/products/figures')).toContain('Wil je ze wel zien?')
    })

    it('is asked first on a direct link, on a page that gives nothing away and is not indexed', async () => {
        const html = await $fetch<string>('/product/prod_mature')

        expect(html).toContain('Dit is een volwassen figuur')
        expect(html).toMatch(/<meta name="robots" content="noindex/)
        expect(html).not.toMatch(LEAK)
        expect(html).not.toContain('application/ld+json')
    })

    it('does not find them in the search results', async () => {
        const {products} = await $fetch<{products: {id: string}[]}>('/api/catalog/products?limit=12')

        expect(products.map(({id}) => id)).toEqual(['prod_plain'])
    })
})

describe('a visitor who asked for mature figures', () => {
    it('gets them from the API for this request only', async () => {
        const asked = await $fetch<{products: {id: string}[]}>('/api/catalog/products?mature=true')
        const later = await $fetch<{products: {id: string}[]}>('/api/catalog/products')

        expect(asked.products.map(({id}) => id)).toContain('prod_mature')
        expect(later.products.map(({id}) => id)).not.toContain('prod_mature')
    })

    // Earlier versions of the site saved this choice, and those cookies last for a year
    it.each(['/', '/products/figures', '/product/prod_mature'])('starts without them again on %s', async (path) => {
        const html = await $fetch<string>(path, {headers: {cookie: 'mature-figures=show'}})

        expect(html).not.toMatch(LEAK)
    })
})

describe('a visitor who chose to keep mature figures hidden', () => {
    it('is not asked again', async () => {
        const html = await $fetch<string>('/products/figures', {headers: {cookie: 'mature-figures=hide'}})

        expect(html).toContain('Plain Figure')
        expect(html).not.toContain('Wil je ze wel zien?')
        expect(html).not.toMatch(LEAK)
    })
})

describe('everyone', () => {
    it.each(['/product/prod_unknown', '/products/unknown', '/products/figures/unknown'])(
        'gets a 404 for %s, which does not exist',
        async (path) => {
            expect((await fetch(path)).status).toBe(404)
        }
    )

    it('is sent from the old product overview to the search page', async () => {
        const response = await fetch('/products', {redirect: 'manual'})

        expect(response.status).toBe(301)
        expect(response.headers.get('location')).toBe('/search')
    })

    it('gets a sitemap without mature figures', async () => {
        const xml = await $fetch<string>('/__sitemap__/nl-NL.xml')

        expect(xml).toContain('/product/prod_plain')
        expect(xml).not.toContain('prod_mature')
    })
})
