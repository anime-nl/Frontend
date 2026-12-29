import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mockNuxtImport, mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import type {VueWrapper} from '@vue/test-utils'
import CategoryPage from '~/components/categoryPage.vue'
import MatureNotice from '~/components/matureNotice.vue'
import ProductPage from '~/pages/product/[id]/index.vue'
import SearchPage from '~/pages/search/index.vue'

const {reloadNuxtApp} = vi.hoisted(() => ({reloadNuxtApp: vi.fn()}))
mockNuxtImport('reloadNuxtApp', () => reloadNuxtApp)

const QUESTION = 'Wil je ze ook zien?'
let hiddenMature: number | undefined

registerEndpoint('/api/categories', () => ({product_categories: []}))
registerEndpoint('/api/collections', () => ({collections: []}))
registerEndpoint('/api/product-types', () => ({product_types: [{id: 'ptyp_figures', value: 'Figures'}]}))
registerEndpoint('/api/regions', () => ({regions: [{id: 'reg_nl'}]}))
registerEndpoint('/api/products', () => ({products: [], count: 0, hidden_mature: hiddenMature}))
registerEndpoint('/api/products/prod_hidden', () => ({product: null, mature_hidden: true}))

let wrapper: VueWrapper | undefined

const setChoice = (value: string) => (document.cookie = `mature-figures=${value}; path=/`)
const clearChoice = () => (document.cookie = 'mature-figures=; path=/; max-age=0')
const button = (label: string) => wrapper!.findAll('button').find((candidate) => candidate.text() === label)!

beforeEach(() => {
    clearChoice()
    clearNuxtData()
    hiddenMature = 2
    reloadNuxtApp.mockReset()
})

afterEach(() => {
    wrapper?.unmount()
    clearChoice()
})

describe('mature figures notice', () => {
    it('asks whether the visitor wants to see them, not how old they are', async () => {
        wrapper = await mountSuspended(MatureNotice, {props: {hidden: 1}})

        expect(wrapper.text()).toContain(QUESTION)
        expect(wrapper.text()).not.toMatch(/18|leeftijd|jaar/i)
    })

    it('stays away when the list hides nothing', async () => {
        wrapper = await mountSuspended(MatureNotice, {props: {hidden: 0}})

        expect(wrapper.text()).toBe('')
    })

    it('remembers that the visitor wants to see them, then loads the page again', async () => {
        wrapper = await mountSuspended(MatureNotice, {props: {hidden: 1}})
        reloadNuxtApp.mockImplementation(() => expect(document.cookie).toContain('mature-figures=show'))

        await button('Tonen').trigger('click')

        await vi.waitFor(() => expect(reloadNuxtApp).toHaveBeenCalledTimes(1))
    })

    it('remembers that they stay hidden and goes away, without loading the page again', async () => {
        wrapper = await mountSuspended(MatureNotice, {props: {hidden: 1}})

        await button('Verborgen houden').trigger('click')

        await vi.waitFor(() => expect(document.cookie).toContain('mature-figures=hide'))
        expect(wrapper.text()).toBe('')
        expect(reloadNuxtApp).not.toHaveBeenCalled()
    })

    it.each(['show', 'hide'])('does not ask again after the choice "%s"', async (choice) => {
        setChoice(choice)
        wrapper = await mountSuspended(MatureNotice, {props: {hidden: 1}})

        expect(wrapper.text()).toBe('')
    })
})

describe('where the question is asked', () => {
    it('is above a category that hides figures', async () => {
        wrapper = await mountSuspended(CategoryPage, {props: {handle: 'figures', title: 'Figuren'}})

        expect(wrapper.text()).toContain(QUESTION)
    })

    it('is not on a category that hides nothing', async () => {
        hiddenMature = undefined
        wrapper = await mountSuspended(CategoryPage, {props: {handle: 'figures', title: 'Figuren'}})

        expect(wrapper.text()).not.toContain(QUESTION)
    })

    it('is above search results that hide figures', async () => {
        wrapper = await mountSuspended(SearchPage, {route: '/search'})

        await vi.waitFor(() => expect(wrapper!.text()).toContain(QUESTION))
    })
})

describe('the switch in the search filters', () => {
    const matureSwitch = () => wrapper!.find('#mature-switch')

    it('is off until the visitor asked for mature figures', async () => {
        wrapper = await mountSuspended(SearchPage, {route: '/search'})

        expect(matureSwitch().attributes('aria-checked')).toBe('false')
    })

    it('hides them again', async () => {
        setChoice('show')
        wrapper = await mountSuspended(SearchPage, {route: '/search'})
        expect(matureSwitch().attributes('aria-checked')).toBe('true')

        await matureSwitch().trigger('click')

        await vi.waitFor(() => expect(reloadNuxtApp).toHaveBeenCalledTimes(1))
        expect(document.cookie).toContain('mature-figures=hide')
    })
})

describe('a direct link to a hidden figure', () => {
    it('asks first, and keeps search engines away', async () => {
        wrapper = await mountSuspended(ProductPage, {route: '/product/prod_hidden'})

        expect(wrapper.find('h1').text()).toBe('Dit is een volwassen figuur')
        expect(wrapper.find('img').exists()).toBe(false)
        await vi.waitFor(() =>
            expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex')
        )
    })

    it('shows the figure after the visitor asked for it', async () => {
        wrapper = await mountSuspended(ProductPage, {route: '/product/prod_hidden'})

        await button('Tonen').trigger('click')

        await vi.waitFor(() => expect(reloadNuxtApp).toHaveBeenCalledTimes(1))
        expect(document.cookie).toContain('mature-figures=show')
    })
})
