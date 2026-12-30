// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
    ssr: true,
    modules: ['@nuxt/ui', '@nuxtjs/sitemap', '@nuxt/eslint', 'nuxt-gtag', '@nuxtjs/i18n'],
    css: ['~/assets/css/main.css'],
    compatibilityDate: '2025-07-15',
    devtools: {enabled: true},
    app: {
        head: {
            title: 'AnimeNL',
            titleTemplate: '%s | AnimeNL',
            link: [
                // favicon.ico covers legacy browsers that ignore <link> tags; icon.png is the full-resolution
                // source (1024x1024) for browsers, bookmarks and search engines that support larger icons
                {rel: 'icon', href: '/favicon.ico', sizes: '48x48'},
                {rel: 'icon', type: 'image/png', href: '/icon.png', sizes: '1024x1024'},
                {rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180'}
            ]
        }
    },
    site: {
        // Used to build the sitemap and absolute URLs; only cosmetic locally since the sitemap isn't crawled there
        url: process.env.SITE_URL || 'https://animenl.nl',
        name: 'AnimeNL'
    },
    sitemap: {
        // Product URLs change as the Medusa catalog changes, so they are fetched at request time instead of at build
        sources: ['/api/sitemap-urls']
    },
    i18n: {
        // Dutch has no URL prefix (primary market); English and German are prefixed (/en/..., /de/...)
        defaultLocale: 'nl',
        strategy: 'prefix_except_default',
        // Required to emit fully-qualified hreflang/canonical URLs (useLocaleHead in app.vue) -
        // search engines ignore a relative alternate link
        baseUrl: process.env.SITE_URL || 'https://animenl.nl',
        locales: [
            {code: 'nl', language: 'nl-NL', name: 'Nederlands', file: 'nl.json'},
            // en-GB over en-US: pricing is always EUR, and GB number formatting reads more naturally for EUR
            {code: 'en', language: 'en-GB', name: 'English', file: 'en.json'},
            {code: 'de', language: 'de-DE', name: 'Deutsch', file: 'de.json'}
        ],
        detectBrowserLanguage: {
            useCookie: true,
            cookieKey: 'i18n_redirected',
            redirectOn: 'root',
            fallbackLocale: 'nl'
        }
    },
    gtag: {
        id: process.env.GA_MEASUREMENT_ID || '',
        // Never track the dev container or a build without a measurement id
        enabled: process.env.NODE_ENV === 'production' && !!process.env.GA_MEASUREMENT_ID,
        // Loading is deferred until the visitor grants consent, see app/components/cookieConsentBanner.vue
        initMode: 'manual',
        initCommands: [
            [
                'consent',
                'default',
                {
                    analytics_storage: 'denied',
                    ad_storage: 'denied',
                    ad_user_data: 'denied',
                    ad_personalization: 'denied',
                    wait_for_update: 500
                }
            ]
        ]
    },
    vite: {
        optimizeDeps: {
            include: ['@vue/devtools-core', '@vue/devtools-kit', 'qs']
        }
    },
    ui: {
        // The design has one light look
        colorMode: false
    },
    fonts: {
        // Downloaded while building and served by the site itself, so visitors never contact Google
        families: [
            {name: 'Nunito', provider: 'google', weights: ['600 900'], styles: ['normal'], subsets: ['latin']},
            {name: 'Titan One', provider: 'google', weights: [400], styles: ['normal'], subsets: ['latin']}
        ]
    },
    icon: {
        // As images from CSS the icons cannot get the thicker lines of the design
        mode: 'svg',
        serverBundle: {
            collections: ['lucide']
        }
    },
    runtimeConfig: {
        // URL the Nuxt server uses to reach Medusa; differs from MEDUSA_URL inside the dev container
        medusaServerUrl: process.env.MEDUSA_SERVER_URL || process.env.MEDUSA_URL,
        medusaPublishableKey: process.env.MEDUSA_PUBLISHABLE_KEY,
        medusaSalesChannelId: process.env.MEDUSA_SALES_CHANNEL_ID,
        // Shipping profile ids used to pick which shipping options to show at checkout (see server/api/checkout/shipping-options.get.ts)
        medusaBrievenbusShippingProfileId: process.env.MEDUSA_BRIEVENBUS_SHIPPING_PROFILE_ID,
        medusaPakketShippingProfileId: process.env.MEDUSA_PAKKET_SHIPPING_PROFILE_ID,
        // SMTP server for the /support forms
        smtpHost: process.env.SMTP_HOST,
        smtpPort: Number(process.env.SMTP_PORT) || 587,
        smtpUser: process.env.SMTP_USER,
        smtpPass: process.env.SMTP_PASS,
        // Secret that signs the order page links (/orders/[id]?token=...); the Medusa order confirmation email must use the same value
        orderLinkSecret: process.env.ORDER_LINK_SECRET,
        public: {
            supportEmail: 'info@animenl.nl',
            // Lets the cookie consent banner know whether there is anything to ask consent for
            gaEnabled: process.env.NODE_ENV === 'production' && !!process.env.GA_MEASUREMENT_ID
        }
    }
})
