import {describe, expect, it} from 'vitest'
import {renderSupportEmail} from '../../server/utils/supportEmail'

const request = {
    topic: 'returns',
    name: 'Jan Jansen',
    email: 'jan@example.nl',
    orderNumber: '1001',
    reason: 'wantToReturn',
    message: 'Hoi,\nHet doosje is <b>kapot</b>.',
    website: ''
}

describe('renderSupportEmail', () => {
    it('puts the topic, order and reason in the subject', () => {
        expect(renderSupportEmail(request, 'nl', 'https://animenl.nl').subject).toBe(
            '[Retourneren en terugbetalen] Bestelling 1001 - Ik wil een artikel retourneren'
        )
    })

    it('shows every field in the HTML and the plain text', () => {
        const {html, text} = renderSupportEmail(request, 'nl', 'https://animenl.nl')

        for (const value of ['Retourneren en terugbetalen', 'Jan Jansen', 'jan@example.nl', '1001']) {
            expect(html).toContain(value)
            expect(text).toContain(value)
        }
    })

    it('shows what the visitor typed as text, with its line breaks', () => {
        const {html, text} = renderSupportEmail(request, 'nl', 'https://animenl.nl')

        expect(html).toContain('Hoi,\nHet doosje is &lt;b&gt;kapot&lt;/b&gt;.')
        expect(html).toContain('white-space:pre-wrap')
        expect(text).toContain(request.message)
    })

    it('escapes the other fields too', () => {
        const {html} = renderSupportEmail({...request, name: '"><script>', orderNumber: "'<i>"}, 'nl', '')

        expect(html).not.toContain('<script>')
        expect(html).not.toContain('<i>')
    })

    it('shows a dash without an order number', () => {
        const {subject, text} = renderSupportEmail({...request, orderNumber: ''}, 'en', '')

        expect(subject).toBe('[Returns and refunds] I want to return an item')
        expect(text).toContain('Order number: -')
    })

    it('loads the logo from the website', () => {
        expect(renderSupportEmail(request, 'nl', 'https://animenl.nl/').html).toContain(
            'src="https://animenl.nl/logo-email.png"'
        )
    })
})
