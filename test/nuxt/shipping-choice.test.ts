import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import {createError, readBody} from 'h3'
import ShippingChoice from '~/components/cart/shippingChoice.vue'
import type {ShippingPlan} from '#shared/utils/shippingPlan'

const MARCH = '2999-03-31'
const DECEMBER = '2999-12-31'

const mug = {id: 'mug', available_from: 'now', can_ship: ['now', MARCH, DECEMBER]}
const figure = {id: 'figure', available_from: MARCH, can_ship: [MARCH, DECEMBER]}
const plush = {id: 'plush', available_from: DECEMBER, can_ship: [DECEMBER]}

const shipment = (id: string, ...items: (typeof mug)[]) => ({
    id,
    ships_on: id === 'now' || id === 'later' ? null : id,
    waits_for_stock: id === 'later',
    item_total: 50,
    items,
    shipping_method: null
})
const moments = ['now', MARCH, DECEMBER]
const together: ShippingPlan = {mode: 'together', moments, shipments: [shipment(DECEMBER, mug, figure, plush)]}
const split: ShippingPlan = {
    mode: 'split',
    moments,
    shipments: [shipment('now', mug), shipment(MARCH, figure), shipment(DECEMBER, plush)]
}

let plan: ShippingPlan | null
let savedChoice: unknown
let saveShouldFail = false
/** Lets the answer of the server wait until a test is ready for it. */
let serverReady: Promise<void> | undefined

registerEndpoint('/api/cart', () => ({
    cart: {
        id: 'cart_1',
        currency_code: 'eur',
        items: ['mug', 'figure', 'plush']
            .slice(0, plan?.moments.length)
            .map((id) => ({id, title: `Een ${id}`, quantity: 1, unit_price: 50}))
    },
    shipping_plan: plan
}))
registerEndpoint('/api/cart/shipping-choice', {
    method: 'POST',
    handler: async (event) => {
        if (saveShouldFail) throw createError({statusCode: 500})
        await serverReady
        savedChoice = await readBody(event)
        plan = {...split, mode: (savedChoice as ShippingPlan).mode}
        return {shipping_plan: plan}
    }
})

let wrapper: Awaited<ReturnType<typeof mountSuspended>> | undefined

/** Mounts the choice and waits until the cart has been loaded. */
async function mountChoice() {
    const choice = await mountSuspended(ShippingChoice, {attachTo: document.body})
    wrapper = choice
    await vi.waitFor(() => expect(useNuxtData('cart').data.value).toBeTruthy())
    return choice
}
type Choice = Awaited<ReturnType<typeof mountChoice>>

const checkedMode = (choice: Choice) =>
    choice
        .findAll('input[type="radio"]')
        .map(({element}) => element as HTMLInputElement)
        .find(({checked}) => checked)?.value
const shipmentTexts = (choice: Choice) => choice.findAll('ol > li').map((item) => item.text())

beforeEach(() => {
    plan = together
    savedChoice = undefined
    saveShouldFail = false
    serverReady = undefined
    clearNuxtData()
    useToast().clear()
})
afterEach(() => wrapper?.unmount())

describe('shipping choice', () => {
    it.each([
        ['everything becomes available at the same time', {...together, moments: ['now']}],
        ['Medusa could not give a shipping plan', null]
    ])('is not shown when %s', async (_reason, onlyPlan) => {
        plan = onlyPlan
        const choice = await mountChoice()

        expect(choice.find('section').exists()).toBe(false)
    })

    it('keeps everything together by default and says until when', async () => {
        const choice = await mountChoice()

        expect(checkedMode(choice)).toBe('together')
        expect(choice.text()).toContain('verwacht vanaf 31 december 2999. Je betaalt één keer verzendkosten.')
        expect(shipmentTexts(choice)).toHaveLength(1)
        expect(shipmentTexts(choice)[0]).toContain('Eén zending')
    })

    it('shows what is in every shipment and when it ships after splitting', async () => {
        const choice = await mountChoice()

        await choice.find('input[value="split"]').setValue()

        await vi.waitFor(() => expect(shipmentTexts(choice)).toHaveLength(3))
        expect(savedChoice).toEqual({mode: 'split', ships_with: {}})
        const [first, second] = shipmentTexts(choice)
        expect(first).toContain('Zending 1 van 3')
        expect(first).toContain('Binnen 2 tot 3 werkdagen in huis')
        expect(first).toContain('Een mug')
        expect(second).toContain('Verwacht vanaf 31 maart 2999')
        expect(second).toContain('Een figure')
        expect(choice.emitted('changed')).toHaveLength(1)
    })

    it('says that a backorder ships once it is in stock, without a date', async () => {
        const backorder = {id: 'figure', available_from: 'later', can_ship: ['later']}
        const both = ['now', 'later']
        plan = {
            mode: 'custom',
            moments: both,
            shipments: [shipment('now', {...mug, can_ship: both}), shipment('later', backorder)]
        }
        const choice = await mountChoice()

        const [, second] = shipmentTexts(choice)
        expect(second).toContain('Zodra alles op voorraad is')
        expect(second).toContain('Op nabestelling')
        expect(choice.text()).toContain('We bewaren alles tot het laatste artikel op voorraad is.')
        expect(choice.text()).not.toContain('Invalid Date')
    })

    it('starts choosing per item with as many shipments as possible, also after keeping everything together', async () => {
        const choice = await mountChoice()
        expect(checkedMode(choice)).toBe('together')

        await choice.find('input[value="custom"]').setValue()

        // Medusa ships items that are not listed as soon as they are available
        await vi.waitFor(() => expect(savedChoice).toEqual({mode: 'custom', ships_with: {}}))
    })

    it('moves one item to another shipment, and leaves out items that have no choice', async () => {
        plan = {...split, mode: 'custom'}
        const choice = await mountChoice()
        const selects = choice.findAllComponents({name: 'USelect'})
        expect(selects.map((select) => select.props('items').map(({value}: {value: string}) => value))).toEqual([
            ['now', MARCH, DECEMBER],
            [MARCH, DECEMBER]
        ])

        selects[0]!.vm.$emit('update:modelValue', MARCH)

        await vi.waitFor(() =>
            expect(savedChoice).toEqual({mode: 'custom', ships_with: {mug: MARCH, figure: MARCH, plush: DECEMBER}})
        )
    })

    it('names the shipments an item can go with', async () => {
        plan = {...split, mode: 'custom'}
        const choice = await mountChoice()
        const [mugSelect] = choice.findAllComponents({name: 'USelect'})

        expect(mugSelect!.props('items').map(({label}: {label: string}) => label)).toEqual([
            'Directe zending',
            'Zending van 31 maart 2999',
            'Zending van 31 december 2999'
        ])
        expect(choice.find('[role="combobox"]').attributes('aria-label')).toBe('Met welke zending gaat Een mug mee?')
    })

    it('does not offer choosing per item for two items, where it adds nothing', async () => {
        plan = {mode: 'together', moments: ['now', MARCH], shipments: [shipment(MARCH, mug, figure)]}
        const choice = await mountChoice()

        expect(choice.findAll('input[type="radio"]')).toHaveLength(2)
    })

    it('keeps the focus and saves the last choice when somebody walks through the options with the keyboard', async () => {
        let answer = () => {}
        serverReady = new Promise((resolve) => (answer = resolve))
        const choice = await mountChoice()
        const custom = choice.find('input[value="custom"]')

        await choice.find('input[value="split"]').setValue()
        ;(custom.element as HTMLInputElement).focus()
        await custom.setValue()
        expect(document.activeElement).toBe(custom.element)
        answer()

        await vi.waitFor(() => expect(savedChoice).toEqual({mode: 'custom', ships_with: {}}))
        await vi.waitFor(() => expect(choice.emitted('changed')).toHaveLength(1))
        expect(checkedMode(choice)).toBe('custom')
        expect(document.activeElement).toBe(custom.element)
    })

    it('returns the focus to an item that moved to another shipment', async () => {
        plan = {...split, mode: 'custom', shipments: [shipment(MARCH, mug, figure), shipment(DECEMBER, plush)]}
        const choice = await mountChoice()

        choice.findAllComponents({name: 'USelect'})[0]!.vm.$emit('update:modelValue', 'now')

        await vi.waitFor(() => expect(shipmentTexts(choice)).toHaveLength(3))
        await vi.waitFor(() =>
            expect(document.activeElement?.getAttribute('aria-label')).toBe('Met welke zending gaat Een mug mee?')
        )
    })

    it('tells screen readers what the choice did', async () => {
        const choice = await mountChoice()
        expect(choice.find('[role="status"]').text()).toBe('')

        await choice.find('input[value="split"]').setValue()

        await vi.waitFor(() =>
            expect(choice.find('[role="status"]').text()).toBe('Je keuze is opgeslagen. Je krijgt 3 zendingen.')
        )
    })

    it('goes back to the saved choice and says so when saving fails', async () => {
        saveShouldFail = true
        const choice = await mountChoice()

        await choice.find('input[value="split"]').setValue()

        await vi.waitFor(() => expect(useToast().toasts.value[0]?.title).toContain('kon niet worden opgeslagen'))
        expect(checkedMode(choice)).toBe('together')
        expect(choice.emitted('changed')).toBeUndefined()
    })
})
