import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import type {VueWrapper} from '@vue/test-utils'
import {createError, getQuery} from 'h3'
import CategoryPage from '~/pages/products/[section]/[category].vue'
import SectionPage from '~/pages/products/[section]/index.vue'
import {catalogProduct} from '../fixtures/catalogProduct'

let requests: Record<string, unknown>[] = []
let total = 1
let fails = false
registerEndpoint('/api/catalog/products', (event) => {
    const query = getQuery(event)
    requests.push(query)
    if (fails) throw createError({statusCode: 502})
    const offset = Number(query.offset ?? 0)
    const products = offset < total ? [catalogProduct({id: `prod_${offset}`, title: `Product ${offset}`})] : []
    return {products, count: total, limit: 1, offset, hidden_mature: 0}
})

let wrapper: VueWrapper | undefined

const open = async (path: string) => {
    wrapper = await mountSuspended(path.split('/').length > 3 ? CategoryPage : SectionPage, {route: path})
    return wrapper
}
const button = (label: string) => wrapper!.findAll('button').find((candidate) => candidate.text() === label)!

beforeEach(() => {
    clearNuxtData()
    requests = []
    total = 1
    fails = false
})

afterEach(() => wrapper?.unmount())

describe('category page', () => {
    it('shows all products of a section', async () => {
        const page = await open('/products/figures')

        expect(page.find('h1').text()).toBe('Figuren')
        expect(page.text()).toContain('Product 0')
        expect(requests[0]).toMatchObject({category: 'figures'})
    })

    it('shows the products of one part of a section, and marks it', async () => {
        const page = await open('/products/figures/nendoroids')

        expect(requests[0]).toMatchObject({category: 'nendoroids'})
        expect(page.find('main a[aria-current="page"], nav a[aria-current="page"]').text()).toBe('Nendoroids')
    })

    it('sets a title without the invisible hyphens the heading uses', async () => {
        await open('/products/keychains')

        await vi.waitFor(() => expect(document.title).toBe('Sleutelhangers | AnimeNL'))
    })

    it('filters on availability through the url', async () => {
        await open('/products/figures')

        await button('Op voorraad').trigger('click')

        await vi.waitFor(() => expect(requests.at(-1)).toMatchObject({availability: 'in_stock'}))
        expect(useRouter().currentRoute.value.query).toEqual({availability: 'in_stock'})
    })

    it('starts with the availability and sort order of the url', async () => {
        await open('/products/figures?availability=preorder&sort=price_asc')

        expect(requests[0]).toMatchObject({availability: 'preorder', sort: 'price_asc'})
    })

    it('adds the next products when asked, and stops offering that at the end', async () => {
        total = 2
        const page = await open('/products/figures')

        await button('Meer producten laden').trigger('click')

        await vi.waitFor(() => expect(page.text()).toContain('Product 1'))
        expect(page.text()).toContain('Product 0')
        expect(button('Meer producten laden')).toBeUndefined()
    })

    it('offers all products when a filter leaves none', async () => {
        total = 0
        await open('/products/figures?availability=in_stock')

        await button('Alles tonen').trigger('click')

        await vi.waitFor(() => expect(requests.at(-1)).not.toHaveProperty('availability'))
    })

    it('can try again after an error', async () => {
        fails = true
        const page = await open('/products/figures')
        await vi.waitFor(() => expect(page.find('[role="alert"]').exists()).toBe(true))

        fails = false
        await page.find('[role="alert"] button').trigger('click')

        await vi.waitFor(() => expect(page.text()).toContain('Product 0'))
    })
})
