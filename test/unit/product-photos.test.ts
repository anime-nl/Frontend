import {describe, expect, it} from 'vitest'
import {listProductPhotos} from '#shared/utils/productPhotos'

describe('listProductPhotos', () => {
    it('lists the photos in their order', () => {
        const images = [{url: 'front.jpg'}, {url: 'back.jpg'}]
        expect(listProductPhotos({thumbnail: 'main.jpg', images})).toEqual(['front.jpg', 'back.jpg'])
    })

    it('uses the main photo when there are no others', () => {
        expect(listProductPhotos({thumbnail: 'main.jpg', images: []})).toEqual(['main.jpg'])
    })

    it('is empty for a product without photos', () => {
        expect(listProductPhotos({thumbnail: null})).toEqual([])
    })
})
