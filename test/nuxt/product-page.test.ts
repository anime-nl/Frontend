import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {mountSuspended, registerEndpoint} from '@nuxt/test-utils/runtime'
import {createError, readBody} from 'h3'
import ProductPage from '~/pages/product/[id]/index.vue'
import {catalogProduct} from '../fixtures/catalogProduct'
import product from '../fixtures/product.json'

const backorderableInStock = structuredClone(product.product)
backorderableInStock.variants[0]!.allow_backorder = true
backorderableInStock.variants[0]!.inventory_quantity = 5

const outOfStock = structuredClone(product.product)
outOfStock.variants[0]!.inventory_quantity = 0
outOfStock.variants[0]!.allow_backorder = false

const onBackorder = structuredClone(product.product)
onBackorder.variants[0]!.inventory_quantity = 0
onBackorder.variants[0]!.allow_backorder = true

const futureRelease = '2999-12-01'

const preorder = structuredClone(product.product) as typeof product.product & {metadata: Record<string, string>}
preorder.metadata = {preorder_release_date: futureRelease}
preorder.variants[0]!.allow_backorder = true
preorder.variants[0]!.inventory_quantity = 0

const releasedPreorder = structuredClone(preorder)
releasedPreorder.metadata = {preorder_release_date: '2020-01-01'}

const soldOutPreorder = structuredClone(preorder)
soldOutPreorder.variants[0]!.allow_backorder = false

const unlimitedStock = structuredClone(product.product)
unlimitedStock.variants[0]!.manage_inventory = false

const discounted = structuredClone(product.product)
discounted.variants[0]!.calculated_price!.original_amount = 15.9

const singleImage = structuredClone(product.product)
singleImage.images = [product.product.images[0]!]

const noImages = structuredClone(product.product)
noImages.images = []
noImages.thumbnail = null as unknown as string

const sizeOption = structuredClone(product.product.options[0]!)
sizeOption.values = [sizeOption.values[0]!, {...sizeOption.values[0]!, id: 'optval_large', value: 'Large'}]
const largeVariant = structuredClone(product.product.variants[0]!)
largeVariant.id = 'variant_large'
largeVariant.sku = '6974096538769'
largeVariant.options = [{...largeVariant.options[0]!, id: 'optval_large', value: 'Large'}]
largeVariant.calculated_price!.calculated_amount = 15.9
largeVariant.calculated_price!.original_amount = 15.9
const multiVariant = structuredClone(product.product)
multiVariant.options = [sizeOption]
multiVariant.variants = [product.product.variants[0]!, largeVariant]

const noCollectionWithTags = structuredClone(product.product)
noCollectionWithTags.collection = null as unknown as typeof product.product.collection
;(noCollectionWithTags as {tags: {id: string; value: string}[]}).tags = [{id: 'tag_1', value: 'Rare'}]

registerEndpoint('/api/products/prod_1', () => ({product: product.product, region_id: 'reg_nl'}))
registerEndpoint('/api/products/prod_missing', () => {
    throw createError({statusCode: 404, statusMessage: 'Product not found'})
})
registerEndpoint('/api/products/prod_no_collection', () => ({product: noCollectionWithTags, region_id: 'reg_nl'}))
registerEndpoint('/api/products/prod_backorder', () => ({product: backorderableInStock, region_id: 'reg_nl'}))
registerEndpoint('/api/products/prod_out_of_stock', () => ({product: outOfStock, region_id: 'reg_nl'}))
registerEndpoint('/api/products/prod_on_backorder', () => ({product: onBackorder, region_id: 'reg_nl'}))
registerEndpoint('/api/products/prod_preorder', () => ({product: preorder, region_id: 'reg_nl'}))
registerEndpoint('/api/products/prod_released_preorder', () => ({product: releasedPreorder, region_id: 'reg_nl'}))
registerEndpoint('/api/products/prod_sold_out_preorder', () => ({product: soldOutPreorder, region_id: 'reg_nl'}))
registerEndpoint('/api/products/prod_unlimited', () => ({product: unlimitedStock, region_id: 'reg_nl'}))
registerEndpoint('/api/products/prod_discounted', () => ({product: discounted, region_id: 'reg_nl'}))
registerEndpoint('/api/products/prod_single_image', () => ({product: singleImage, region_id: 'reg_nl'}))
registerEndpoint('/api/products/prod_no_images', () => ({product: noImages, region_id: 'reg_nl'}))
registerEndpoint('/api/products/prod_multi_variant', () => ({product: multiVariant, region_id: 'reg_nl'}))
registerEndpoint('/api/cart', () => ({cart}))

const related = {products: [catalogProduct({title: 'Klee Keychain'})], series: 'Genshin Impact'}
registerEndpoint(`/api/catalog/related/${product.product.id}`, () => related)

let cart: {item_total: number; currency_code: string} | null = null
let lastCartItemsBody: unknown
let itemsShouldFail = false

registerEndpoint('/api/cart/items', {
    method: 'POST',
    handler: async (event) => {
        lastCartItemsBody = await readBody(event)
        if (itemsShouldFail) throw createError({statusCode: 500})
        cart = {item_total: 80.05, currency_code: 'eur'}
        return {cart}
    }
})

let wrapper: Awaited<ReturnType<typeof mountProduct>> | undefined

const mountProduct = (id = 'prod_1') => mountSuspended(ProductPage, {route: `/product/${id}`, attachTo: document.body})

const addToCartButton = () =>
    wrapper!
        .findAllComponents({name: 'UButton'})
        .find((button) => ['In mandje', 'Pre-order nu', 'Nu nabestellen'].includes(button.props('label') ?? ''))

beforeEach(() => {
    cart = null
    lastCartItemsBody = undefined
    itemsShouldFail = false
})

afterEach(() => {
    wrapper?.unmount()
})

describe('product page', () => {
    it('shows the product title', async () => {
        wrapper = await mountProduct()

        expect(wrapper.find('h1').text()).toBe(product.product.title)
    })

    it('shows another photo after choosing it', async () => {
        wrapper = await mountProduct()

        await wrapper.find('button[aria-label="Foto 2 tonen"]').trigger('click')

        expect(wrapper.find(`img[alt="${product.product.title}"]`).attributes('src')).toBe(
            product.product.images[1]!.url
        )
    })

    it('has no maximum quantity for a variant that is in stock and backorderable', async () => {
        wrapper = await mountProduct('prod_backorder')

        const quantityInput = wrapper.findComponent({name: 'CartQuantityStepper'})
        expect(quantityInput.props('max')).toBe(Infinity)
    })

    it('caps the maximum quantity to the stock of a variant that is not backorderable', async () => {
        wrapper = await mountProduct()

        const quantityInput = wrapper.findComponent({name: 'CartQuantityStepper'})
        expect(quantityInput.props('max')).toBe(25)
    })

    describe('pre-order', () => {
        it('offers a pre-order with the release date instead of a backorder', async () => {
            wrapper = await mountProduct('prod_preorder')

            expect(addToCartButton()!.props('label')).toBe('Pre-order nu')
            expect(wrapper.text()).toContain('Verschijnt op 1 december 2999')
            expect(wrapper.text()).not.toContain('Nu nabestellen')
        })

        it('lets a pre-order be added to the cart', async () => {
            wrapper = await mountProduct('prod_preorder')

            await addToCartButton()!.trigger('click')
            await vi.waitFor(() => expect(lastCartItemsBody).toBeDefined())
        })

        it('treats a product whose release date has passed as a regular backorder', async () => {
            wrapper = await mountProduct('prod_released_preorder')

            expect(addToCartButton()!.props('label')).toBe('Nu nabestellen')
            expect(wrapper.text()).not.toContain('pre-order')
        })

        it('does not offer a pre-order that is sold out', async () => {
            wrapper = await mountProduct('prod_sold_out_preorder')

            expect(addToCartButton()!.props('disabled')).toBe(true)
            expect(wrapper.text()).not.toContain('Verschijnt op')
        })
    })

    it('adds the selected variant and quantity to the cart', async () => {
        wrapper = await mountProduct()

        await addToCartButton()!.trigger('click')
        await vi.waitFor(() => expect(lastCartItemsBody).toBeDefined())

        expect(lastCartItemsBody).toEqual({variant_id: product.product.variants[0]!.id, quantity: 1})
    })

    it('shows the way to the cart and to free shipping after adding', async () => {
        wrapper = await mountProduct()
        expect(wrapper.find('[role="progressbar"]').exists()).toBe(false)

        await addToCartButton()!.trigger('click')

        await vi.waitFor(() =>
            expect(wrapper!.text().replaceAll('\u00A0', ' ')).toContain('Besteed nog € 19,95 voor gratis verzending')
        )
        expect(wrapper.find('a[href="/cart"]').exists()).toBe(true)
    })

    it('shows more of the same series', async () => {
        wrapper = await mountProduct()

        expect(wrapper.text()).toContain('Meer van Genshin Impact')
        expect(wrapper.text()).toContain('Klee Keychain')
        expect(wrapper.find('a[href="/search?tag=Genshin+Impact"]').exists()).toBe(true)
    })

    it('adds the chosen quantity to the cart', async () => {
        wrapper = await mountProduct()

        await wrapper.findComponent({name: 'CartQuantityStepper'}).vm.$emit('update:modelValue', 3)
        await addToCartButton()!.trigger('click')
        await vi.waitFor(() => expect(lastCartItemsBody).toBeDefined())

        expect(lastCartItemsBody).toEqual({variant_id: product.product.variants[0]!.id, quantity: 3})
    })

    it('stops showing a loading button when adding to the cart fails', async () => {
        itemsShouldFail = true
        wrapper = await mountProduct()

        await addToCartButton()!.trigger('click')
        await vi.waitFor(() => expect(lastCartItemsBody).toBeDefined())
        await vi.waitFor(() => expect(addToCartButton()!.props('loading')).toBe(false))
    })

    it('shows unlimited stock as in stock with no maximum quantity, in the default (Dutch) locale', async () => {
        wrapper = await mountProduct('prod_unlimited')

        expect(wrapper.text()).toContain('Op voorraad')
        const quantityInput = wrapper.findComponent({name: 'CartQuantityStepper'})
        expect(quantityInput.props('max')).toBe(Infinity)
    })

    it('shows the original price struck through when the variant is discounted', async () => {
        wrapper = await mountProduct('prod_discounted')

        const eur = (amount: number) =>
            new Intl.NumberFormat('nl-NL', {style: 'currency', currency: 'EUR'}).format(amount)
        expect(wrapper.text()).toContain(eur(10.9))
        expect(wrapper.text()).toContain(eur(15.9))
    })

    it('does not offer to choose between photos when there is one', async () => {
        wrapper = await mountProduct('prod_single_image')

        expect(wrapper.find('button[aria-label^="Foto"]').exists()).toBe(false)
        expect(wrapper.find('img').exists()).toBe(true)
    })

    it('shows a placeholder icon when the product has no images', async () => {
        wrapper = await mountProduct('prod_no_images')

        expect(wrapper.findComponent({name: 'ProductGallery'}).find('img').exists()).toBe(false)
        const icons = wrapper.findAllComponents({name: 'UIcon'}).map((icon) => icon.props('name'))
        expect(icons).toContain('i-lucide-image-off')
    })

    it('shows an option selector for a product with more than one variant', async () => {
        wrapper = await mountProduct('prod_multi_variant')

        expect(wrapper.text()).toContain('Large')
    })

    it('switches the selected variant and price when choosing a different option', async () => {
        wrapper = await mountProduct('prod_multi_variant')

        const eur = (amount: number) =>
            new Intl.NumberFormat('nl-NL', {style: 'currency', currency: 'EUR'}).format(amount)
        expect(wrapper.text()).toContain(eur(10.9))

        const largeOption = wrapper
            .findAllComponents({name: 'UButton'})
            .find((button) => button.props('label') === 'Large')
        await largeOption!.trigger('click')

        expect(wrapper.text()).toContain(eur(15.9))

        await addToCartButton()!.trigger('click')
        await vi.waitFor(() => expect(lastCartItemsBody).toEqual({variant_id: 'variant_large', quantity: 1}))
    })

    it('shows a 404 for a product the store does not have', async () => {
        wrapper = await mountProduct('prod_missing')

        expect(useError().value).toMatchObject({statusCode: 404, statusMessage: 'Product not found', fatal: true})
        expect(wrapper.text()).toBe('')
        await clearError()
    })

    it('links a tag to the products that share it', async () => {
        wrapper = await mountProduct('prod_no_collection')

        expect(wrapper.find('a[href="/search?tag=Rare"]').text()).toBe('Rare')
    })

    it('disables adding to cart for a variant that is out of stock', async () => {
        wrapper = await mountProduct('prod_out_of_stock')

        const quantityInput = wrapper.findComponent({name: 'CartQuantityStepper'})
        expect(quantityInput.props('disabled')).toBe(true)
        expect(addToCartButton()!.props('disabled')).toBe(true)
    })

    describe('Product structured data', () => {
        const productJsonLd = async () => {
            await vi.waitFor(() => expect(document.querySelector('script[type="application/ld+json"]')).not.toBeNull())
            const script = document.querySelector('script[type="application/ld+json"]')!
            return JSON.parse(script.innerHTML)
        }

        it('describes an in-stock product with its price and availability', async () => {
            wrapper = await mountProduct()

            expect(await productJsonLd()).toEqual({
                '@context': 'https://schema.org',
                '@type': 'Product',
                name: product.product.title,
                description: product.product.description,
                image: [product.product.images[0]!.url, product.product.images[1]!.url],
                sku: product.product.variants[0]!.sku,
                offers: {
                    '@type': 'Offer',
                    price: 10.9,
                    priceCurrency: 'EUR',
                    availability: 'https://schema.org/InStock',
                    url: 'http://localhost:3000/product/prod_1'
                }
            })
        })

        it('marks an out-of-stock product as OutOfStock', async () => {
            wrapper = await mountProduct('prod_out_of_stock')

            expect((await productJsonLd()).offers.availability).toBe('https://schema.org/OutOfStock')
        })

        it('marks a pre-order as PreOrder and gives the release date', async () => {
            wrapper = await mountProduct('prod_preorder')

            const {offers} = await productJsonLd()
            expect(offers.availability).toBe('https://schema.org/PreOrder')
            expect(offers.availabilityStarts).toBe(futureRelease)
        })

        it('marks a backorderable, out-of-stock product as BackOrder', async () => {
            wrapper = await mountProduct('prod_on_backorder')

            expect((await productJsonLd()).offers.availability).toBe('https://schema.org/BackOrder')
        })
    })
})
