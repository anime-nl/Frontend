# Stickervel Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. The shop owner asked for one uninterrupted run without subagents.

**Goal:** Rebuild the AnimeNL storefront from scratch in the chosen "Stickervel" design, on catalog routes in Medusa that can filter, sort and group the whole catalog.

**Architecture:** Medusa gets four `/store/catalog/*` routes that answer from one in-memory index of the catalog (prices and stock through Medusa's own modules, rebuilt at most once a minute). Nitro forwards them to the browser as `/api/catalog/*` and passes on whether the visitor asked for mature figures. The Nuxt app is rebuilt page by page on themed Nuxt UI components; cart, checkout, auth, order links, support mail and i18n keep their server code and URLs.

**Tech Stack:** Nuxt 4, Nuxt UI 4, Tailwind 4, @nuxtjs/i18n, Medusa 2.12.6, Vitest, Jest (Medusa).

**Spec:** the Design canvas "Stickervel" (https://claude.ai/artifact/6TTeMxrVFoqwFotQb4YxcM), boards Main, Categorie, Preorders, Zoeken, Product, Mandje, Afrekenen, Melding, Bestelling, Account, Inloggen, Support, Supportformulier, Cookiemelding and their `Telefoon-` versions.

## Global Constraints

- Everything in `AGENTS.md` applies: tests first, Prettier, JSDoc on every function, no comments that restate code, commits per topic, Medusa committed in the submodule.
- No new dependencies. Fonts come from `@nuxt/fonts`, which Nuxt UI already installs and which self-hosts them.
- Copy exists in nl, en and de. Policies: 14 days return, 2 to 3 business days shipping, customer pays return shipping, unused in original packaging, Mollie, info@animenl.nl. Nothing else is promised.
- Colors: ink `#12233d`, azure `#4aabf2`, cloud `#a9dafb`, mist `#d9eefd`, sun `#ffd84d`, butter `#ffe88f`, deep `#1d3a61`, muted `#3d5573`, stock green `#17683f`, pre-order blue `#0b4f8a`, error `#a11d2b`.
- Type: Titan One 400 for headings, Nunito 600 to 900 for everything else. Touch targets are at least 44px.
- Every existing URL keeps working. No horizontal scroll at 1280, 768, 390 and 360 px.
- Mature figures stay out of every list, count, sitemap and page source until the visitor chooses to see them.
- The browser never talks to Medusa.

## Decisions

| Question                                   | Decision                                                                                                                           | Why                                                                                   |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| How does Medusa filter on price and stock? | One index per region and sales channel, built with `query.graph`, `calculated_price` and `getVariantAvailability`, kept 60 seconds | 614 products fit in memory, prices stay Medusa's own instead of re-implemented in SQL |
| What is a "series"?                        | The product's most used tag that is not a maker, not `Mature` and not `Original Character`/`VTuber`                                | Tags mix makers, series and characters, e.g. `MegaHouse, Frieren, Fern`               |
| How are makers recognised?                 | A list of the shop's makers plus the maker name in the product's own `heo_safety` data                                             | Tags have no kind in Medusa                                                           |
| What does "op voorraad" mean?              | Physical stock above zero (or stock not managed) and not a pre-order                                                               | The 2 to 3 day promise only holds then                                                |
| Pre-orders page with 449 items             | 12 per month, "Meer uit <maand>" loads the rest                                                                                    | 89 items in one month                                                                 |
| Paging                                     | A "Meer producten laden" button instead of infinite scroll                                                                         | The design has one, and the footer stays reachable                                    |
| Categories                                 | `shared/utils/shopSections.ts` lists sections and subcategories, used by menu, pages, search and sitemap                           | Names need translation, Medusa's are English only                                     |
| Search URL                                 | `category` keeps the old handles; `tag` replaces `collection`                                                                      | Collections only repeat the product types                                             |
| Mixed cart (stock and pre-order)           | The cart shows per line what is a pre-order; no promise about split shipping                                                       | The shop has no stated policy                                                         |

## Review Focus

1. A pre-order whose release date is today or past must stop being a pre-order everywhere (Task 1, Task 3).
2. A visitor without the cookie must not learn of a mature figure through counts per series, related products or the pre-orders page (Task 2, Task 3).
3. A product with several variants cannot be added from a card, only opened (Task 1, Task 5).
4. A hand-edited URL (`?min_price=abc&sort=x&tag=unknown`) must show results or the empty state, never an error (Task 2, Task 7).
5. The first page and "Meer laden" must not repeat or skip products when the list has ties (Task 1).

## File Structure

**Medusa (`medusa/src`)**

- `utils/catalog/types.ts`: `CatalogProduct`, `CatalogEntry`, `CatalogFilters`, `CatalogSort`
- `utils/catalog/series.ts`: maker recognition and series choice
- `utils/catalog/entry.ts`: Medusa product to `CatalogEntry`
- `utils/catalog/query.ts`: parse, filter, sort, page
- `utils/catalog/groups.ts`: pre-order months, series counts, related products
- `utils/catalog/index-cache.ts`: loads and caches the index
- `api/store/catalog/{products,preorders,series}/route.ts`, `api/store/catalog/products/[id]/related/route.ts`

**Shared (`shared/utils`)**: `catalog.ts` (types of the answers, availability label key), `shopSections.ts`, `productSafety.ts`; `preorder.ts` gains `formatReleaseMonth`. `productFilters.ts` and `discovery.ts` go.

**Server (`server`)**: `utils/catalog.ts` (`fetchCatalog`), `api/catalog/{products,preorders,series}.get.ts`, `api/catalog/related/[id].get.ts`. `api/{products,categories,collections,product-types,regions}.ts`, `utils/filteredProducts.ts` go; `utils/matureProducts.ts` keeps only `wantsMature`.

**App (`app`)**: `app.config.ts` (Nuxt UI theme), `assets/css/main.css` (tokens), `components/site/{Header,Footer,LocaleLinks}.vue`, `components/page/{Band,Breadcrumbs,Notice}.vue`, `components/catalog/{Card,Grid,List,MatureNotice}.vue`, `components/product/{Details,Gallery,Safety,MatureQuestion}.vue`, `components/cart/{Totals,PromoCode,QuantityStepper}.vue`, `components/order/{Timeline,Table}.vue`, `components/CookieConsentBanner.vue`; composables `useCatalogList`, `useAddToCart`; pages at their current URLs plus `/preorders`.

---

### Task 1: Medusa catalog rules

**Files:** Create `medusa/src/utils/catalog/{types,series,entry,query,groups}.ts`; test `medusa/src/utils/catalog/__tests__/{series,entry,query,groups}.unit.spec.ts`

**Interfaces, produces:**

```ts
type Availability = 'in_stock' | 'preorder' | 'backorder' | 'sold_out'
interface CatalogProduct {
  id: string; title: string; subtitle: string | null; thumbnail: string | null
  series: string | null
  price: number | null; original_price: number | null; currency_code: string
  availability: Availability
  stock: number | null            // null when the shop does not count it
  release_date: string | null     // YYYY-MM-DD, only for a pre-order
  variant_id: string | null       // only when there is one variant and it can be ordered
  updated_at: string
}
interface CatalogEntry { product: CatalogProduct; type: string | null; categories: string[]; tags: string[]; mature: boolean; created_at: string; searchText: {title: string; tags: string; rest: string} }
type CatalogSort = 'newest' | 'title' | 'price_asc' | 'price_desc'
interface CatalogFilters { q; type; category; tag; availability; onSale; minPrice; maxPrice; addedWithinDays; releaseMonth; includeMature }
isMaker(tag: string, makersOfProduct: string[]): boolean
seriesOf(tags: string[], makersOfProduct: string[], usage: Map<string, number>): string | null
toCatalogEntries(products: RawProduct[], stock: Record<string, {availability?: number | null}>, now: Date): CatalogEntry[]
parseCatalogRequest(query: Record<string, unknown>): {filters: CatalogFilters; sort?: CatalogSort; limit: number; offset: number}
listProducts(entries, request, now): {products; count; limit; offset; hidden_mature}
groupPreorders(entries, {months, perMonth, includeMature}): {months: {month: string; count: number; products: CatalogProduct[]}[]; hidden_mature: number}
countSeries(entries, includeMature): {name: string; count: number}[]
relatedProducts(entries, id, limit, includeMature): {series: string | null; products: CatalogProduct[]}
```

- [x] Tests for `series`: `['MegaHouse','Frieren','Fern']` gives `Frieren`; `['Taito','Hatsune Miku']` gives `Hatsune Miku`; only a maker gives `null`; `Mature` and `Original Character` are never a series; a maker unknown to the list is recognised by `heo_safety` company `TAITO CORPORATION`.
- [x] Tests for `entry`: stock 3 is `in_stock` with `stock: 3`; release date tomorrow with backorder is `preorder` with stock hidden; **release date today is not a preorder** (Review 1); zero stock with backorder is `backorder`; without is `sold_out`; unmanaged is `in_stock` with `stock: null`; cheapest variant sets the price; **two variants give `variant_id: null`** (Review 3); missing price gives `null`.
- [x] Tests for `query`: every filter; `q` matches all words, ignores case and accents, title matches come before tag matches; recommended order is in stock, pre-order, backorder, sold out, newest first in each; **paging a list of ties two at a time returns every product once** (Review 5); **invalid values are ignored, limit is capped at 100** (Review 4); mature entries are left out and counted in `hidden_mature`.
- [x] Tests for `groups`: months ascending, `perMonth` caps products but not `count`; **series counts, months and related leave out mature** (Review 2); related prefers the same series, falls back to the same type, never contains the product itself.
- [x] Run `npm run test:unit`, see them fail, implement, see them pass, commit in the submodule.

### Task 2: Medusa catalog routes

**Files:** Create `medusa/src/utils/catalog/index-cache.ts`, the four routes; test `medusa/src/utils/catalog/__tests__/index-cache.unit.spec.ts`, `medusa/src/__tests__/api/store-catalog.unit.spec.ts`; document in `medusa/README.md`

**Interfaces, produces:** `loadCatalog(req): Promise<CatalogEntry[]>`; `GET /store/catalog/products?q&type&category&tag&availability&on_sale&min_price&max_price&added_within_days&release_month&sort&limit&offset&include_mature`; `GET /store/catalog/preorders?months&per_month&include_mature`; `GET /store/catalog/series?include_mature`; `GET /store/catalog/products/:id/related?limit&include_mature`

- [x] Tests: the index is built once for simultaneous requests, again after 60 seconds, separately per sales channel, and a failed build is not kept; routes pass their params on and answer in the shapes of Task 1; only published products of the key's sales channel are listed.
- [x] Implement, run, commit.
- [x] Run a real Medusa (Postgres and Redis from `.devcontainer`, seeded with `dev/seed.ts`) and check all four routes, prices and stock against `/store/products`.

### Task 3: Nitro catalog routes

**Files:** `shared/utils/{catalog,shopSections,productSafety,preorder}.ts`, `server/utils/{catalog,matureProducts}.ts`, `server/api/catalog/**`, `server/api/sitemap-urls.ts`; tests `test/unit/{catalog-routes,shop-sections,product-safety,preorder,sitemap-urls-route}.test.ts`; extend `test/helpers/fakeMedusa.ts` with the catalog routes

**Interfaces, produces:** `fetchCatalog<T>(event, path, query): Promise<T>`; `/api/catalog/products` takes `section` handles (`category=figures|nendoroids`) and turns them into Medusa's `type` or `category`; `shopSections: ShopSection[]` with `{slug, type, labelKey, inMenu, children: {slug, category, labelKey}[]}`; `findShopCategory(slug)`; `describeSafety(metadata): {warnings: {key: string; params?: object; text?: string}[]; manufacturers: string[]; distributors: string[]} | null`; `formatReleaseMonth('2027-06', 'nl-NL')` is `juni 2027`

- [x] Tests: `include_mature` is only sent when the page asks for it with `mature=true` (see Task 12) and **unknown params are not passed on** (Review 2); unknown params are dropped; a Medusa failure answers 502 without details; the sitemap holds products, categories and `/preorders` per locale without mature figures.
- [x] Implement, delete the replaced routes and their tests, commit.

### Task 4: Theme, header, footer, page parts

**Files:** `nuxt.config.ts` (fonts, light only), `app/app.config.ts`, `app/assets/css/main.css`, `app/app.vue`, `app/error.vue`, `components/site/**`, `components/page/**`, `public/stickers/*.webp`, `public/logo.webp`; tests `test/nuxt/{site-header,site-footer,page-band,cookie-consent-banner,app,error-page}.test.ts`, `test/unit/theme.test.ts`

**Interfaces, produces:** `<PageBand :crumbs :title :subtitle? :sticker? :compact-title? />`, `<PageNotice :sticker :title :text tone="cloud|butter|mist">` with an actions slot, header with search form (GET `/search?q=`), cart count, sign-in or account link, menu; `<PageBand hide-search>` is `definePageMeta({headerSearch: false})` for the search page

- [x] Tests: the menu links and marks the current section with `aria-current`; the search form opens `/search?q=`; the badge shows the number of items; footer links point at the support topics; language links keep the current page; a 404 shows the notice with a way home.
- [x] Implement, check at 1280, 390 and 360, commit.

### Task 5: Product card and lists

**Files:** `components/catalog/**`, `composables/{useCatalogList,useAddToCart}.ts`; tests `test/nuxt/{catalog-card,catalog-list,mature-notice}.test.ts`

**Interfaces, produces:** `useCatalogList(query: () => CatalogQuery)` returns `{products, count, hiddenMature, hasMore, loading, failed, loadMore}` and renders on the server; `useAddToCart()` returns `{add(variantId, quantity, title), adding}`

- [x] Tests: status texts per availability ("Pre-order, juni 2027", "3 op voorraad"); the plus button adds one and shows a message; **no plus button without `variant_id`**; the old price is struck through; "Meer producten laden" appends and disappears at the end; a failed load shows a message with retry.
- [x] Implement, commit.

### Task 6: Home, categories, pre-orders

**Files:** `pages/index.vue`, `pages/products/index.vue`, `pages/products/[section]/index.vue`, `pages/products/[section]/[sub].vue`, `components/catalog/CategoryPage.vue`, `pages/preorders.vue`; delete the old static category pages; tests `test/nuxt/{home-page,category-page,preorders-page}.test.ts`, `test/e2e/category-pages.test.ts`

- [x] Tests: home shows twelve series with "Meer", four category tiles, eight products in stock and the next four release months; a category page filters on availability and sort through the URL; every old category URL answers 200 and an unknown one 404; the pre-orders page filters per month and loads the rest of a month; `/products` sends visitors to `/search`.
- [x] Implement, commit.

### Task 7: Search

**Files:** `pages/search/index.vue`, `utils/search.ts`; tests `test/nuxt/search-page.test.ts`, `test/unit/search.test.ts`

- [x] Tests: filters come from and go to the URL (400 ms debounce, `replace`); **invalid values fall back** (Review 4); a tag that is not a series still shows in the dropdown; the results are in the server's HTML; "Filters wissen" clears all; the filter panel folds on phones.
- [x] Implement, commit.

### Task 8: Product page

**Files:** `pages/product/[id]/index.vue`, `components/product/**`; tests `test/nuxt/product-page.test.ts`

- [x] Tests: everything the current product test covers (variants, stock limits, pre-order, backorder, JSON-LD, 404) plus: thumbnails switch the photo; the safety block translates known warnings and shows unknown ones as written; related products and "Alles van <serie>" show.
- [x] Implement, commit.

### Task 9: Cart, checkout, return, order

**Files:** `pages/{cart/index,checkout/index,checkout/return,orders/[id]}.vue`, `components/{cart,order}/**`, `server/utils/cart.ts` (adds product metadata for the pre-order label); tests `test/nuxt/{cart-page,checkout-page,checkout-return-page,order-page}.test.ts`

- [x] Tests: all behaviour the current tests cover, plus: a pre-order line shows its release date; a quantity Medusa refuses, for example without enough stock, gives a message; checkout shows the order summary in every step; finished steps are marked; the return page polls and shows each of its four states; an order links to the return form.
- [x] Implement, commit.

### Task 10: Account, login, support

**Files:** `pages/account/**`, `pages/support/**`; tests `test/nuxt/{account-*,support-*}.test.ts`

- [x] Tests: the current behaviour, plus: `/support/returns?order=1042` fills in the order number; the order history shows date, status and total.
- [x] Implement, commit.

### Task 11: Finish

- [x] Remove unused components, composables, translation keys and icon packages; a unit test fails when a key is unused or missing in one of the three languages.
- [x] Update `AGENTS.md`, `README.md`, `docs/known-issues.md`; commit the submodule pointer.
- [x] `bun run check` passes; Medusa `npm run test:unit` passes.
- [x] Walk through the shop against the real local Medusa: search, add, change, check out up to the payment step, order page, sign-in page, support form, all three languages.
- [x] Compare every page with its board at 1280 and 390 px, and check for overflow at 360 and 768 px.

### Task 12: Added by the shop owner during the build

**Files:** `medusa/src/utils/free-shipping.ts`, `medusa/src/migration-scripts/free-shipping.ts`, `shared/utils/shipping.ts`, `components/cart/freeShippingBar.vue`, `composables/useMatureChoice.ts`, `server/utils/matureProducts.ts`; tests `medusa/src/utils/__tests__/free-shipping.unit.spec.ts`, `test/unit/shipping.test.ts`, `test/nuxt/{free-shipping-bar,mature-figures}.test.ts`

- [x] Shipping is free from €100: Medusa gives every shipping option a €0 price from that cart total, once, for the options that exist.
- [x] A progress bar in the cart, at checkout and after adding a product says how much more to spend; home, product page and support mention the amount.
- [x] Choosing to see mature figures is not saved; only the choice to keep them hidden is. A saved `show` from the old site is ignored.

## Going live

1. Deploy the Medusa branch first: the new site needs `/store/catalog/*`; the old site ignores it. Its `medusa db:migrate` also makes shipping free from €100, which applies to the old site right away.
2. Then deploy the website. No new environment variables.
