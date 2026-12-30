import {describe, expect, it} from 'vitest'
import {photoFit} from '../../app/utils/photo'

describe('photoFit', () => {
    it('lets the photo of a figure fill its frame', () => {
        expect(photoFit('Figures')).toContain('object-cover')
    })

    it.each(['TCG', 'Plushies', null, undefined])('keeps the whole photo in view for %s', (type) => {
        expect(photoFit(type)).toBe('object-contain')
    })
})
