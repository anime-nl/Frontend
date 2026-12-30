import type {SupportRequest} from '#shared/utils/support'
import {type SupportedLocale, translate} from '#shared/utils/i18n'

const INK = '#12233d'
const FONT = "'Nunito','Trebuchet MS',Verdana,sans-serif"

/**
 * @param value Text a visitor typed
 * @returns The text, safe to put in HTML
 */
const escapeHtml = (value: string) =>
    value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')

/**
 * Composes the email about a support request, in the look of the emails that Medusa sends to customers
 * (`medusa/src/modules/smtp-notification/layout.ts`).
 * @param request The support request, already validated
 * @param locale The language of the visitor
 * @param siteUrl The public URL of the website, which serves the logo
 * @returns The subject, and the body as HTML and as plain text
 */
export function renderSupportEmail(request: SupportRequest, locale: SupportedLocale, siteUrl: string) {
    const topic = translate(locale, `support.topics.${request.topic}.title`)
    const reason = translate(locale, `support.topics.${request.topic}.reasons.${request.reason}`)
    const orderPrefix = request.orderNumber
        ? `${translate(locale, 'support.email.subjectOrderPrefix', {orderNumber: request.orderNumber})} - `
        : ''
    const fields = [
        ['topicLabel', topic],
        ['reasonLabel', reason],
        ['orderNumberLabel', request.orderNumber || '-'],
        ['nameLabel', request.name],
        ['emailLabel', request.email]
    ].map(([label, value]) => ({label: translate(locale, `support.email.${label}`), value: value!}))

    const rows = fields
        .map(
            ({label, value}) =>
                `<tr><td style="padding:4px 16px 4px 0;color:#3d5573;white-space:nowrap;vertical-align:top">${escapeHtml(label)}</td><td style="padding:4px 0;font-weight:700">${escapeHtml(value)}</td></tr>`
        )
        .join('\n')
    const html = `<!doctype html>
<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(reason)}</title></head>
<body style="margin:0;padding:0;background:#d9eefd">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#d9eefd"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:28px;overflow:hidden;font-family:${FONT};font-size:17px;line-height:1.45;color:${INK}">
<tr><td align="center" style="padding:20px 24px;background:#4aabf2"><img src="${escapeHtml(siteUrl.replace(/\/+$/, ''))}/logo-email.png" alt="AnimeNL" width="124" height="105" style="border:0"></td></tr>
<tr><td style="padding:32px 28px 36px">
<h1 style="margin:0 0 16px;font-size:26px;font-weight:900;line-height:1.15">${escapeHtml(reason)}</h1>
<table role="presentation" cellspacing="0" cellpadding="0">
${rows}
</table>
<p style="margin:20px 0 0;padding:16px 20px;background:#ffe88f;border-radius:20px;white-space:pre-wrap">${escapeHtml(request.message)}</p>
</td></tr>
</table>
</td></tr></table>
</body></html>`

    return {
        subject: `[${topic}] ${orderPrefix}${reason}`,
        html,
        text: [...fields.map(({label, value}) => `${label} ${value}`), '', request.message].join('\n')
    }
}
