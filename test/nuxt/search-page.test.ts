import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import {getQuery} from 'h3'
import SearchPage from '~/pages/search/index.vue'
import {catalogProduct} from '../fixtures/catalogProduct'

let requests: Record<string, unknown>[] = []
let products = [catalogProduct()]
registerEndpoint('/api/catalog/products', (event) => {
    requests.push(getQuery(event))
    return {products, count: products.length, limit: 24, offset: 0, hidden_mature: 0}
})
registerEndpoint('/api/catalog/series', () => ({
    series: [
        {name: 'Hatsune Miku', count: 28},
        {name: 'Arknights', count: 5}
    ]
}))

let wrapper: Awaited<ReturnType<typeof mountSearch>> | undefined

const mountSearch = (route = '/search') => mountSuspended(SearchPage, {route})
const urlQuery = () => useRouter().currentRoute.value.query
const select = (index: number) => wrapper!.findAllComponents({name: 'USelect'})[index]!
const [CATEGORY, ADDED] = [1, 2]

beforeEach(() => {
    clearNuxtData()
    requests = []
    products = [catalogProduct()]
})

afterEach(() => {
    vi.useRealTimers()
    wrapper?.unmount()
})

describe('search page', () => {
    it('searches for what the url says and shows it in the filters', async () => {
        wrapper = await mountSearch('/search?q=miku&category=tcg&tag=Arknights&min_price=5&in_stock=true&sort=newest')

        expect(requests[0]).toMatchObject({
            q: 'miku',
            category: 'tcg',
            tag: 'Arknights',
            min_price: '5',
            availability: 'in_stock',
            sort: 'newest'
        })
        expect((wrapper.find('input[type="search"]').element as HTMLInputElement).value).toBe('miku')
        expect(select(CATEGORY).props('modelValue')).toBe('tcg')
        expect(wrapper.findComponent({name: 'USelectMenu'}).props('modelValue')).toBe('Arknights')
        expect(wrapper.text()).toContain('Pocket Plush Asuka')
    })

    it('searches once after typing stops, and keeps the text in the url', async () => {
        wrapper = await mountSearch()
        const field = wrapper.find('input[type="search"]')

        await field.setValue('mi')
        await field.setValue('miku ')

        await vi.waitFor(() => expect(urlQuery()).toEqual({q: 'miku'}), {timeout: 2000})
        await vi.waitFor(() => expect(requests.at(-1)).toMatchObject({q: 'miku'}))
        expect(requests).toHaveLength(2)
        expect((field.element as HTMLInputElement).value).toBe('miku ')
    })

    it('searches right away on enter', async () => {
        wrapper = await mountSearch()
        await wrapper.find('input[type="search"]').setValue('rin')

        await wrapper.find('form[role="search"]').trigger('submit')

        await vi.waitFor(() => expect(urlQuery()).toEqual({q: 'rin'}), {timeout: 300})
    })

    it('filters on a category and removes that filter again', async () => {
        wrapper = await mountSearch()

        select(CATEGORY).vm.$emit('update:modelValue', 'nendoroids')
        await vi.waitFor(() => expect(requests.at(-1)).toMatchObject({category: 'nendoroids'}))

        select(CATEGORY).vm.$emit('update:modelValue', 'any')
        await vi.waitFor(() => expect(requests.at(-1)).not.toHaveProperty('category'))
        expect(urlQuery()).toEqual({})
    })

    it('filters on when a product was added', async () => {
        wrapper = await mountSearch()

        select(ADDED).vm.$emit('update:modelValue', '30')

        await vi.waitFor(() => expect(requests.at(-1)).toMatchObject({added_within_days: '30'}))
    })

    it('lists the series by name', async () => {
        wrapper = await mountSearch()

        const items = wrapper.findComponent({name: 'USelectMenu'}).props('items') as {label: string}[]
        expect(items.map(({label}) => label)).toEqual(['Alle series', 'Arknights', 'Hatsune Miku'])
    })

    it('also lists a tag that is not a series when a link filters on it', async () => {
        wrapper = await mountSearch('/search?tag=Good%20Smile%20Company')

        const items = wrapper.findComponent({name: 'USelectMenu'}).props('items') as {label: string}[]
        expect(items.map(({label}) => label)).toContain('Good Smile Company')
    })

    it('filters on the price', async () => {
        wrapper = await mountSearch()

        await wrapper.find('input[aria-label="Prijs tot"]').setValue('20')

        await vi.waitFor(() => expect(requests.at(-1)).toMatchObject({max_price: '20'}), {timeout: 2000})
    })

    it.each([
        ['Alleen op voorraad', {availability: 'in_stock'}],
        ['Alleen in de aanbieding', {on_sale: 'true'}]
    ])('filters with "%s"', async (label, expected) => {
        wrapper = await mountSearch()

        const checkbox = wrapper.findAllComponents({name: 'UCheckbox'}).find((box) => box.props('label') === label)!
        checkbox.vm.$emit('update:modelValue', true)

        await vi.waitFor(() => expect(requests.at(-1)).toMatchObject(expected))
    })

    it('follows a link to another search while it is open', async () => {
        wrapper = await mountSearch('/search?q=miku')

        await useRouter().push('/search?q=luffy')

        await vi.waitFor(() => expect(requests.at(-1)).toMatchObject({q: 'luffy'}))
        expect((wrapper.find('input[type="search"]').element as HTMLInputElement).value).toBe('luffy')
    })

    it('clears every filter when nothing matches', async () => {
        products = []
        wrapper = await mountSearch('/search?q=nothing&on_sale=true')
        expect(wrapper.text()).toContain('Niets gevonden')

        const clear = wrapper.findAll('button').filter((button) => button.text() === 'Filters wissen')
        await clear.at(-1)!.trigger('click')

        await vi.waitFor(() => expect(urlQuery()).toEqual({}))
        expect((wrapper.find('input[type="search"]').element as HTMLInputElement).value).toBe('')
    })

    it('opens the filters on a phone', async () => {
        wrapper = await mountSearch()
        const toggle = wrapper.find('button[aria-controls="filters"]')
        expect(toggle.attributes('aria-expanded')).toBe('false')

        await toggle.trigger('click')

        expect(toggle.attributes('aria-expanded')).toBe('true')
        expect(wrapper.find('#filters').classes()).toContain('flex')
    })
})
