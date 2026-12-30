import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import type {VueWrapper} from '@vue/test-utils'
import {getQuery} from 'h3'
import MatureNotice from '~/components/catalog/matureNotice.vue'
import ProductPage from '~/pages/product/[id]/index.vue'
import SectionPage from '~/pages/products/[section]/index.vue'
import SearchPage from '~/pages/search/index.vue'
import {catalogProduct} from '../fixtures/catalogProduct'
import {product} from '../fixtures/product.json'

const HEADING = 'Sommige figuren laten we niet meteen zien'

registerEndpoint('/api/cart', () => ({cart: null}))
registerEndpoint('/api/catalog/series', () => ({series: []}))
registerEndpoint('/api/catalog/related/prod_1', () => ({products: [], series: null}))
registerEndpoint('/api/catalog/products', (event) => {
    const products = getQuery(event).mature === 'true' ? [catalogProduct({title: 'Secret Figure'})] : []
    return {products, count: products.length, limit: 24, offset: 0, hidden_mature: 1 - products.length}
})
registerEndpoint('/api/products/prod_1', (event) =>
    getQuery(event).mature === 'true' ? {product, region_id: 'reg_nl'} : {product: null, mature_hidden: true}
)

let wrapper: VueWrapper | undefined

const setCookie = (value: string) => (document.cookie = `mature-figures=${value}; path=/`)
const clearCookie = () => (document.cookie = 'mature-figures=; path=/; max-age=0')
const button = (label: string) => wrapper!.findAll('button').find((candidate) => candidate.text() === label)!
const matureSwitch = () =>
    wrapper!.findAllComponents({name: 'UCheckbox'}).find((box) => box.props('label') === 'Volwassen figuren tonen')!

beforeEach(() => {
    clearCookie()
    clearNuxtData()
    clearNuxtState('mature-shown')
})

afterEach(() => {
    wrapper?.unmount()
    clearCookie()
})

describe('the question about mature figures', () => {
    it('is only asked when the list leaves some out', async () => {
        wrapper = await mountSuspended(MatureNotice, {props: {hidden: 0}})
        expect(wrapper.text()).toBe('')

        await wrapper.setProps({hidden: 1})
        expect(wrapper.text()).toContain(HEADING)
    })

    it('does not ask how old the visitor is', async () => {
        wrapper = await mountSuspended(MatureNotice, {props: {hidden: 1}})

        expect(wrapper.text()).not.toMatch(/18|leeftijd|jaar/i)
    })

    it('shows the figures after a yes, without saving that', async () => {
        wrapper = await mountSuspended(SectionPage, {route: '/products/figures'})

        await button('Tonen').trigger('click')

        await vi.waitFor(() => expect(wrapper!.text()).toContain('Secret Figure'))
        expect(wrapper.text()).not.toContain(HEADING)
        expect(document.cookie).not.toContain('mature-figures')
    })

    it('goes away after a no, and saves that', async () => {
        wrapper = await mountSuspended(SectionPage, {route: '/products/figures'})

        await button('Verborgen houden').trigger('click')

        await vi.waitFor(() => expect(document.cookie).toContain('mature-figures=hide'))
        expect(wrapper.text()).not.toContain(HEADING)
    })

    it('is not asked again after a saved no', async () => {
        setCookie('hide')
        wrapper = await mountSuspended(MatureNotice, {props: {hidden: 1}})

        expect(wrapper.text()).toBe('')
    })

    it('is asked again when an earlier version of the site saved a yes', async () => {
        setCookie('show')
        wrapper = await mountSuspended(SectionPage, {route: '/products/figures'})

        expect(wrapper.text()).toContain(HEADING)
        expect(wrapper.text()).not.toContain('Secret Figure')
    })
})

describe('the switch in the search filters', () => {
    it('shows the figures for now, also after a saved no', async () => {
        setCookie('hide')
        wrapper = await mountSuspended(SearchPage, {route: '/search'})
        expect(matureSwitch().props('modelValue')).toBe(false)

        matureSwitch().vm.$emit('update:modelValue', true)

        await vi.waitFor(() => expect(wrapper!.text()).toContain('Secret Figure'))
        expect(document.cookie).toContain('mature-figures=hide')
    })

    it('hides them again', async () => {
        wrapper = await mountSuspended(SearchPage, {route: '/search'})
        matureSwitch().vm.$emit('update:modelValue', true)
        await vi.waitFor(() => expect(wrapper!.text()).toContain('Secret Figure'))

        matureSwitch().vm.$emit('update:modelValue', false)

        await vi.waitFor(() => expect(wrapper!.text()).not.toContain('Secret Figure'))
    })
})

describe('a direct link to a hidden figure', () => {
    it('asks first, and keeps search engines away', async () => {
        wrapper = await mountSuspended(ProductPage, {route: '/product/prod_1'})

        expect(wrapper.find('h1').text()).toBe('Dit is een volwassen figuur')
        expect(wrapper.text()).not.toContain(product.title)
        await vi.waitFor(() =>
            expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex')
        )
    })

    it('shows the figure after a yes', async () => {
        wrapper = await mountSuspended(ProductPage, {route: '/product/prod_1'})

        await button('Tonen').trigger('click')

        await vi.waitFor(() => expect(wrapper!.find('h1').text()).toBe(product.title))
    })
})
