import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mockNuxtImport, mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import {createError, readBody} from 'h3'
import OrderSummary from '~/components/cart/orderSummary.vue'
import CheckoutPage from '~/pages/checkout/index.vue'
import type {ShippingPlan} from '#shared/utils/shippingPlan'

const navigateToMock = vi.hoisted(() => vi.fn())
mockNuxtImport('navigateTo', () => navigateToMock)

const cartWithItems = {
    id: 'cart_1',
    currency_code: 'eur',
    subtotal: 18.0,
    tax_total: 3.8,
    item_subtotal: 18.0,
    original_item_tax_total: 3.8,
    discount_total: 0,
    item_total: 21.8,
    total: 21.8,
    promotions: [] as {id: string; code: string | null}[],
    items: [{id: 'item_1', title: 'Acrylic Zhongli Keychain', quantity: 2, unit_price: 10.9}],
    shipping_total: 0
}

const shippingOptions = [
    {id: 'so_standard', name: 'Standard', amount: 4.95},
    {id: 'so_express', name: 'Express', amount: 9.95}
]

const item = {id: 'item_1', available_from: 'now', can_ship: ['now', '2999-03-31']}
const singlePlan: ShippingPlan = {
    mode: 'together',
    moments: ['now'],
    shipments: [{id: 'now', ships_on: null, item_total: 21.8, items: [item], shipping_method: null}]
}
const splitPlan: ShippingPlan = {
    mode: 'split',
    moments: ['now', '2999-03-31'],
    shipments: [
        singlePlan.shipments[0]!,
        {...singlePlan.shipments[0]!, id: '2999-03-31', ships_on: '2999-03-31', item_total: 120}
    ]
}

let plan: ShippingPlan
let lastMethodsBody: unknown
let cart: typeof cartWithItems | {items: []}
let customer: {email: string; first_name: string; last_name: string} | null
let lastAddressBody: unknown

let planShouldFail = false
registerEndpoint('/api/cart', () => ({cart, shipping_plan: planShouldFail ? null : plan}))
registerEndpoint('/api/account/me', () => {
    if (!customer) throw createError({statusCode: 401})
    return {customer}
})
let addressShouldFail = false
let shippingMethodError: number | undefined

registerEndpoint('/api/checkout/address', {
    method: 'POST',
    handler: async (event) => {
        lastAddressBody = await readBody(event)
        if (addressShouldFail) throw createError({statusCode: 500})
        cart = cartWithItems
        return {cart}
    }
})
let optionsShouldFail = false
/** Lets the shipping options wait until a test is ready for them. */
let optionsReady: Promise<void> | undefined
registerEndpoint('/api/checkout/shipping-options', async () => {
    await optionsReady
    if (optionsShouldFail) throw createError({statusCode: 502})
    return {
        shipments: plan.shipments.map(({id, item_total}) => ({
            id,
            options: shippingOptions.map((option) => ({...option, amount: item_total >= 100 ? 0 : option.amount}))
        }))
    }
})
registerEndpoint('/api/cart/shipping-choice', {
    method: 'POST',
    handler: () => {
        plan = {...splitPlan, mode: 'together', shipments: [splitPlan.shipments[1]!]}
        return {shipping_plan: plan}
    }
})
registerEndpoint('/api/checkout/shipping-methods', {
    method: 'POST',
    handler: async (event) => {
        const {methods} = await readBody<{methods: {shipment_id: string; option_id: string}[]}>(event)
        lastMethodsBody = methods
        if (shippingMethodError) throw createError({statusCode: shippingMethodError})
        plan = {
            ...plan,
            shipments: plan.shipments.map((shipment) => {
                const chosen = methods.find(({shipment_id}) => shipment_id === shipment.id)!.option_id
                const {id, name, amount} = shippingOptions.find((option) => option.id === chosen)!
                const price = shipment.item_total >= 100 ? 0 : amount
                return {...shipment, shipping_method: {shipping_option_id: id, name, amount: price}}
            })
        }
        const shippingTotal = plan.shipments.reduce((sum, {shipping_method}) => sum + shipping_method!.amount, 0)
        cart = {
            ...cartWithItems,
            shipping_total: shippingTotal,
            tax_total: 4.66,
            total: cartWithItems.item_total + shippingTotal
        }
        return {shipping_plan: plan}
    }
})
let paymentSessionError: {statusCode: number; statusMessage: string} | undefined
let lastPaymentBody: unknown
/** What changes on the server while the visitor looks at the review. */
let changeBeforePaying = () => {}
registerEndpoint('/api/checkout/payment-session', {
    method: 'POST',
    handler: async (event) => {
        lastPaymentBody = await readBody(event)
        changeBeforePaying()
        if (paymentSessionError) throw createError(paymentSessionError)
        return {redirect_url: 'https://mollie.example/checkout/abc'}
    }
})

const eur = (amount: number) => new Intl.NumberFormat('nl-NL', {style: 'currency', currency: 'EUR'}).format(amount)

/** @returns The amounts in the order summary by their label */
const summaryRows = () =>
    Object.fromEntries(
        wrapper!.findAll('dt').map((label) => [label.text(), label.element.nextElementSibling?.textContent?.trim()])
    )
const mountCheckout = (route = '/checkout') => mountSuspended(CheckoutPage, {route})

const validAddress = {
    email: 'jan@example.nl',
    firstName: 'Jan',
    lastName: 'Jansen',
    street: 'Kerkstraat',
    houseNumber: '12',
    postalCode: '1234 AB',
    city: 'Amsterdam'
}

async function fillAddress(wrapper: Awaited<ReturnType<typeof mountCheckout>>) {
    for (const [field, value] of Object.entries(validAddress)) {
        await wrapper.find(`[name="${field}"]`).setValue(value)
    }
}

const submitAddress = async (wrapper: Awaited<ReturnType<typeof mountCheckout>>) => {
    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(lastAddressBody).not.toBeUndefined())
}

let wrapper: Awaited<ReturnType<typeof mountCheckout>> | undefined

beforeEach(() => {
    cart = cartWithItems
    plan = singlePlan
    lastMethodsBody = undefined
    customer = null
    lastAddressBody = undefined
    addressShouldFail = false
    planShouldFail = false
    optionsShouldFail = false
    optionsReady = undefined
    shippingMethodError = undefined
    paymentSessionError = undefined
    changeBeforePaying = () => {}
    navigateToMock.mockClear()
})

afterEach(() => {
    wrapper?.unmount()
})

describe('checkout page', () => {
    it('redirects to /cart when the cart has no items', async () => {
        cart = {items: []}
        wrapper = await mountCheckout()

        expect(navigateToMock).toHaveBeenCalledWith('/cart')
    })

    it('redirects to the locale-prefixed /cart when browsing a non-default locale', async () => {
        cart = {items: []}
        wrapper = await mountCheckout('/en/checkout')

        expect(navigateToMock).toHaveBeenCalledWith('/en/cart')
    })

    it('pre-fills the address form for a signed-in customer', async () => {
        customer = {email: 'mies@example.nl', first_name: 'Mies', last_name: 'Bakker'}
        wrapper = await mountCheckout()

        expect((wrapper.find('[name="email"]').element as HTMLInputElement).value).toBe('mies@example.nl')
        expect((wrapper.find('[name="firstName"]').element as HTMLInputElement).value).toBe('Mies')
        expect((wrapper.find('[name="lastName"]').element as HTMLInputElement).value).toBe('Bakker')
    })

    it('splitting a combined autofilled street value fills the house-number field', async () => {
        wrapper = await mountCheckout()

        await wrapper.find('[name="street"]').setValue('Kerkstraat 12A')

        expect((wrapper.find('[name="street"]').element as HTMLInputElement).value).toBe('Kerkstraat')
        expect((wrapper.find('[name="houseNumber"]').element as HTMLInputElement).value).toBe('12A')
    })

    it('does not split a house number while the customer is still typing, only once they move on from the field', async () => {
        wrapper = await mountCheckout()
        const street = wrapper.find('[name="street"]')

        for (const partial of ['K', 'Ke', 'Kerkstraat', 'Kerkstraat 1', 'Kerkstraat 12A']) {
            ;(street.element as HTMLInputElement).value = partial
            await street.trigger('input')
        }

        expect((street.element as HTMLInputElement).value).toBe('Kerkstraat 12A')
        expect((wrapper.find('[name="houseNumber"]').element as HTMLInputElement).value).toBe('')

        await street.trigger('change')

        expect((street.element as HTMLInputElement).value).toBe('Kerkstraat')
        expect((wrapper.find('[name="houseNumber"]').element as HTMLInputElement).value).toBe('12A')
    })

    it('does not override a house number the customer already typed', async () => {
        wrapper = await mountCheckout()

        await wrapper.find('[name="houseNumber"]').setValue('5')
        await wrapper.find('[name="street"]').setValue('Kerkstraat 12A')

        expect((wrapper.find('[name="houseNumber"]').element as HTMLInputElement).value).toBe('5')
    })

    it('submitting the address loads shipping options with formatted prices', async () => {
        wrapper = await mountCheckout()

        await fillAddress(wrapper)
        await submitAddress(wrapper)

        expect(lastAddressBody).toMatchObject({email: 'jan@example.nl', firstName: 'Jan', country: 'NL'})
        await vi.waitFor(() => expect(wrapper!.text()).toContain('Standard'))
        expect(wrapper.text()).toContain(eur(4.95))
        expect(wrapper.text()).toContain('Express')
        expect(wrapper.text()).toContain(eur(9.95))
    })

    it('choosing a shipping method and continuing shows the order review', async () => {
        wrapper = await mountCheckout()
        await fillAddress(wrapper)
        await submitAddress(wrapper)
        await vi.waitFor(() => expect(wrapper!.find('input[type="radio"]').exists()).toBe(true))

        await wrapper.find('input[value="so_express"]').setValue()

        await wrapper.find('form').trigger('submit')
        await vi.waitFor(() => expect(wrapper!.text()).toContain('Controleer je bestelling'))

        expect(wrapper.text()).toContain('Acrylic Zhongli Keychain')
        expect(wrapper.text()).toContain('Express')
    })

    it('shows an error and stays on the address step when saving the address fails', async () => {
        addressShouldFail = true
        wrapper = await mountCheckout()

        await fillAddress(wrapper)
        await submitAddress(wrapper)

        await vi.waitFor(() =>
            expect(wrapper!.text()).toContain('Er ging iets mis bij het opslaan van je adres. Probeer het opnieuw.')
        )
        expect(wrapper.text()).not.toContain('Standard')
    })

    it('going back from the shipping step returns to the address step', async () => {
        wrapper = await mountCheckout()
        await fillAddress(wrapper)
        await submitAddress(wrapper)
        await vi.waitFor(() => expect(wrapper!.find('input[type="radio"]').exists()).toBe(true))

        const backButton = wrapper.findAllComponents({name: 'UButton'}).find((button) => button.text() === 'Terug')
        await backButton!.trigger('click')

        expect(wrapper.find('[name="email"]').exists()).toBe(true)
    })

    it('shows an error and stays on the shipping step when setting the shipping method fails', async () => {
        shippingMethodError = 500
        wrapper = await mountCheckout()
        await fillAddress(wrapper)
        await submitAddress(wrapper)
        await vi.waitFor(() => expect(wrapper!.find('input[type="radio"]').exists()).toBe(true))

        await wrapper.find('input[value="so_standard"]').setValue()
        await wrapper.find('form').trigger('submit')

        await vi.waitFor(() =>
            expect(wrapper!.text()).toContain(
                'Er ging iets mis bij het instellen van je verzendmethode. Probeer het opnieuw.'
            )
        )
        expect(wrapper.text()).not.toContain('Controleer je bestelling')
    })

    async function reachReviewStep(w: Awaited<ReturnType<typeof mountCheckout>>) {
        await fillAddress(w)
        await submitAddress(w)
        await vi.waitFor(() => expect(w.find('input[type="radio"]').exists()).toBe(true))
        await w.find('input[value="so_standard"]').setValue()
        await w.find('form').trigger('submit')
        await vi.waitFor(() => expect(w.text()).toContain('Controleer je bestelling'))
    }

    function findPayButton(w: Awaited<ReturnType<typeof mountCheckout>>) {
        return w.findAllComponents({name: 'UButton'}).find((button) => button.text().startsWith('Betalen, '))
    }

    it('paying redirects the browser to the Mollie checkout URL', async () => {
        wrapper = await mountCheckout()
        await reachReviewStep(wrapper)

        await findPayButton(wrapper)!.trigger('click')

        await vi.waitFor(() =>
            expect(navigateToMock).toHaveBeenCalledWith('https://mollie.example/checkout/abc', {external: true})
        )
        expect(lastPaymentBody).toEqual({total: 26.75, locale: 'nl'})
    })

    it.each([
        ['the total changed', {statusCode: 409, statusMessage: 'The total has changed'}],
        ['a shipment changed', {statusCode: 400, statusMessage: 'Cart has no shipping method'}]
    ])('goes back to the shipping step with the current shipments when %s', async (_reason, error) => {
        paymentSessionError = error
        changeBeforePaying = () => {
            plan = {
                ...singlePlan,
                moments: ['later'],
                shipments: [{...singlePlan.shipments[0]!, id: 'later', waits_for_stock: true}]
            }
        }
        wrapper = await mountCheckout()
        await reachReviewStep(wrapper)

        await findPayButton(wrapper)!.trigger('click')

        await vi.waitFor(() => expect(wrapper!.text()).toContain('Er is iets veranderd in je mandje'))
        await wrapper.find('form').trigger('submit')
        await vi.waitFor(() => expect(wrapper!.text()).toContain('Controleer je bestelling'))
        expect(lastMethodsBody).toEqual([{shipment_id: 'later', option_id: 'so_standard'}])
    })

    describe('while the shipping options are not up to date', () => {
        const continueButton = () => wrapper!.findAll('button').find((button) => button.text().includes('Door naar'))!
        const optionInputs = () => wrapper!.findAll('[role="radiogroup"] input')

        /** Goes to the shipping step of a cart with two shipments, and combines them. */
        async function combineShipments() {
            plan = splitPlan
            wrapper = await mountCheckout()
            await fillAddress(wrapper)
            await submitAddress(wrapper)
            await vi.waitFor(() => expect(optionInputs()).toHaveLength(4))
        }

        it('does not let the visitor choose or continue', async () => {
            await combineShipments()
            let answer = () => {}
            optionsReady = new Promise((resolve) => (answer = resolve))

            await wrapper!.find('input[value="together"]').setValue()

            await vi.waitFor(() => expect(plan.mode).toBe('together'))
            expect(continueButton().attributes('disabled')).toBeDefined()
            expect(optionInputs().every((input) => input.attributes('disabled') !== undefined)).toBe(true)
            answer()
            await vi.waitFor(() => expect(continueButton().attributes('disabled')).toBeUndefined())
            expect(optionInputs()).toHaveLength(2)
        })

        it('offers to try again when they cannot be loaded', async () => {
            await combineShipments()
            optionsShouldFail = true
            await wrapper!.find('input[value="together"]').setValue()

            await vi.waitFor(() => expect(wrapper!.text()).toContain('verzendmethodes konden niet worden geladen'))
            expect(optionInputs()).toHaveLength(0)
            expect(wrapper!.text()).not.toContain('Voor dit adres is geen verzendmethode beschikbaar')
            expect(continueButton().attributes('disabled')).toBeDefined()

            optionsShouldFail = false
            await wrapper!
                .findAll('button')
                .find((button) => button.text() === 'Opnieuw proberen')!
                .trigger('click')
            await vi.waitFor(() => expect(optionInputs()).toHaveLength(2))
            expect(wrapper!.text()).not.toContain('verzendmethodes konden niet worden geladen')
        })
    })

    it('offers to try again when Medusa could not divide the cart over shipments', async () => {
        planShouldFail = true
        wrapper = await mountCheckout()
        await fillAddress(wrapper)
        await submitAddress(wrapper)
        await vi.waitFor(() => expect(wrapper!.text()).toContain('verzendmethodes konden niet worden geladen'))

        planShouldFail = false
        await wrapper
            .findAll('button')
            .find((button) => button.text() === 'Opnieuw proberen')!
            .trigger('click')

        await vi.waitFor(() => expect(wrapper!.text()).toContain('Express'))
    })

    it('says that shipping costs of a pre-order can still change', async () => {
        plan = {...singlePlan, shipments: [{...splitPlan.shipments[1]!, item_total: 21.8}]}
        wrapper = await mountCheckout()
        expect(wrapper.text()).toContain('krijg je het verschil terug')
    })

    it('loads the shipments again when one changed on the shipping step', async () => {
        wrapper = await mountCheckout()
        await fillAddress(wrapper)
        await submitAddress(wrapper)
        await vi.waitFor(() => expect(wrapper!.find('input[type="radio"]').exists()).toBe(true))
        shippingMethodError = 400
        plan = {...singlePlan, moments: ['later'], shipments: [{...singlePlan.shipments[0]!, id: 'later'}]}
        await wrapper.find('form').trigger('submit')
        await vi.waitFor(() => expect(wrapper!.text()).toContain('Er is iets veranderd in je mandje'))

        shippingMethodError = undefined
        await wrapper.find('form').trigger('submit')

        await vi.waitFor(() => expect(lastMethodsBody).toEqual([{shipment_id: 'later', option_id: 'so_standard'}]))
    })

    it('shows an error when starting the payment fails', async () => {
        paymentSessionError = {statusCode: 502, statusMessage: 'Could not start payment'}
        wrapper = await mountCheckout()
        await reachReviewStep(wrapper)

        await findPayButton(wrapper)!.trigger('click')

        await vi.waitFor(() => expect(wrapper!.text()).toContain('Er ging iets mis bij het starten van je betaling'))
        expect(navigateToMock).not.toHaveBeenCalledWith(expect.stringContaining('mollie'), expect.anything())
    })

    it('going back from the review step returns to the shipping step', async () => {
        wrapper = await mountCheckout()
        await reachReviewStep(wrapper)

        const backButton = wrapper.findAllComponents({name: 'UButton'}).find((button) => button.text() === 'Terug')
        await backButton!.trigger('click')

        expect(wrapper.find('input[type="radio"]').exists()).toBe(true)
    })

    it('shows the items, the chosen shipping and the VAT in the total', async () => {
        wrapper = await mountCheckout()
        await reachReviewStep(wrapper)

        expect(summaryRows()).toEqual({
            Subtotaal: eur(21.8),
            Verzending: eur(4.95),
            'Waarvan btw': eur(4.66),
            Totaal: eur(26.75)
        })
        expect(findPayButton(wrapper)!.text()).toBe(`Betalen, ${eur(26.75)}`)
    })

    it('does not guess the shipping costs before a method is chosen', async () => {
        wrapper = await mountCheckout()

        expect(summaryRows()).toMatchObject({Verzending: 'volgende stap', Totaal: eur(21.8)})
    })

    it('chooses the first shipping method, which is the cheapest', async () => {
        wrapper = await mountCheckout()
        await fillAddress(wrapper)
        await submitAddress(wrapper)
        await vi.waitFor(() => expect(wrapper!.find('input[type="radio"]').exists()).toBe(true))

        expect((wrapper.find('input[value="so_standard"]').element as HTMLInputElement).checked).toBe(true)
    })

    describe('with two shipments', () => {
        beforeEach(() => {
            plan = splitPlan
        })

        /** Fills in the address and waits for the options of the given number of shipments. */
        async function reachShippingStep(count: number) {
            wrapper = await mountCheckout()
            await fillAddress(wrapper)
            await submitAddress(wrapper)
            await vi.waitFor(() => expect(wrapper!.findAll('[role="radiogroup"]')).toHaveLength(count))
            return wrapper
        }

        it('asks for a shipping method per shipment, with the price of that shipment', async () => {
            const page = await reachShippingStep(2)
            const [first, second] = page.findAll('[role="radiogroup"]')

            expect(first!.attributes('aria-label')).toBe('Verzendmethode, Zending 1 van 2')
            expect(first!.text()).toContain(eur(4.95))
            expect(second!.text()).toContain('Gratis')

            await second!.find('input[value="so_express"]').setValue()
            await page.find('form').trigger('submit')

            await vi.waitFor(() => expect(page.text()).toContain('Controleer je bestelling'))
            expect(lastMethodsBody).toEqual([
                {shipment_id: 'now', option_id: 'so_standard'},
                {shipment_id: '2999-03-31', option_id: 'so_express'}
            ])
        })

        it('shows every shipment with its date and method in the review, and one total to pay', async () => {
            const page = await reachShippingStep(2)
            await page.find('form').trigger('submit')
            await vi.waitFor(() => expect(page.text()).toContain('Controleer je bestelling'))

            expect(page.text()).toContain('Zending 2 van 2')
            expect(page.text()).toContain('Verwacht vanaf 31 maart 2999')
            expect(findPayButton(page)!.text()).toBe(`Betalen, ${eur(26.75)}`)
        })

        it('loads the shipping methods again after choosing to ship together', async () => {
            const page = await reachShippingStep(2)

            await page.find('input[value="together"]').setValue()

            await vi.waitFor(() => expect(page.findAll('[role="radiogroup"]')).toHaveLength(1))
            expect(page.find('[role="radiogroup"]').text()).toContain('Gratis')
            await page.find('form').trigger('submit')
            await vi.waitFor(() =>
                expect(lastMethodsBody).toEqual([{shipment_id: '2999-03-31', option_id: 'so_standard'}])
            )
        })
    })

    describe('with free shipping', () => {
        beforeEach(() => {
            cart = {...cartWithItems, item_total: 100, total: 100}
            plan = {...singlePlan, shipments: [{...singlePlan.shipments[0]!, item_total: 100}]}
        })

        it('says so before the shipping step', async () => {
            wrapper = await mountCheckout()

            expect(summaryRows()).toMatchObject({Verzending: 'Gratis'})
        })

        it('still shows the price of a shipping method that is not free', async () => {
            cart = {
                ...cartWithItems,
                item_total: 100,
                shipping_total: 9.95,
                total: 109.95
            }
            wrapper = await mountSuspended(OrderSummary, {props: {shippingChosen: true}})

            await vi.waitFor(() => expect(summaryRows()).toMatchObject({Verzending: eur(9.95), Totaal: eur(109.95)}))
        })
    })
})
