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

const SHOW = {headers: {cookie: 'mature-figures=show'}}
const LEAK = /Secret Figure|secret\.jpg/

describe('a visitor who did not ask for mature figures', () => {
    it.each(['/', '/products/figures'])('gets a page without them on %s', async (path) => {
        const html = await $fetch<string>(path)

        expect(html).toContain('Plain Figure')
        expect(html).not.toMatch(LEAK)
    })

    it('is asked about them above the figures', async () => {
        expect(await $fetch<string>('/products/figures')).toContain('Wil je ze ook zien?')
    })

    it('is asked first on a direct link, on a page that gives nothing away and is not indexed', async () => {
        const html = await $fetch<string>('/product/prod_mature')

        expect(html).toContain('Dit is een volwassen figuur')
        expect(html).toMatch(/<meta name="robots" content="noindex/)
        expect(html).not.toMatch(LEAK)
        expect(html).not.toContain('application/ld+json')
    })

    it('does not find them in the search results', async () => {
        const {products} = await $fetch<{products: {id: string}[]}>('/api/products?limit=12')

        expect(products.map(({id}) => id)).toEqual(['prod_plain'])
    })
})

describe('a visitor who asked for mature figures', () => {
    // The cookie has to reach the API while the server renders the page, or the figures would stay hidden
    it.each(['/', '/products/figures', '/product/prod_mature'])('sees them on %s', async (path) => {
        const html = await $fetch<string>(path, SHOW)

        expect(html).toContain('Secret Figure')
        expect(html).not.toContain('Wil je ze')
    })
})

describe('everyone', () => {
    it('gets a 404 for a product that does not exist', async () => {
        expect((await fetch('/product/prod_unknown')).status).toBe(404)
    })

    it('gets a sitemap without mature figures', async () => {
        const xml = await $fetch<string>('/__sitemap__/nl-NL.xml')

        expect(xml).toContain('/product/prod_plain')
        expect(xml).not.toContain('prod_mature')
    })
})
