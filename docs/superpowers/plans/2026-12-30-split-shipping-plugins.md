# Split Shipping and the Medusa Plugins Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. The shop owner prefers no subagents.

**Goal:** Make the PostNL, finance, invoice and heo plugins handle orders that were split over shipments or that wait for a release.

**Architecture:** An order stays one parcel, so every plugin keeps working per order. The backend describes the shipment in `order.metadata.shipment`; plugins read that when it is there and work without it (bol.com and older orders). Whether an order can ship is decided by real stock, not by dates, in one place: the PostNL plugin, where labels are made.

**Tech Stack:** Medusa 2.12.6, Jest, `@medusajs/ui`, Nuxt 4 (Task 3 only).

**Spec:** [split shipping design](../specs/2026-12-30-split-shipping-design.md)

## What was checked

The plugins' code was read at PostNL 0.1.2, finance 0.8.1, invoice 0.1.0, heo 0.4.1, bol 0.4.1 and stock-checker 0.1.0. _Run_ means that the plugin's own code ran against split orders in the local shop. No plugin was tested with its outside service.

| Plugin        | Verdict                   | Findings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostNL        | **Blocks going live**     | 1. An order with letterbox and parcel products cannot be fulfilled (run: "Shipping profile … does not match"). The plugin buys the label first, so it is paid for before this fails. 2. An order that waits for a pre-order ships without a warning, and stock goes to -1 (run). 3. **Not caused by split shipping:** it reads the total of every order as €0, so parcels above €40 do not start with insurance (run). The live shop has the same plugin and Medusa version, but was not checked. |
| Our own code  | **Fix before going live** | 1. An item on backorder without a release date counts as in stock: no choice, and "2 to 3 business days" (run). 2. When a release date moves, the order, its page and the admin card keep the old date (read).                                                                                                                                                                                                                                                                                    |
| finance       | Numbers slightly off      | 1. The fixed payment fee is counted per order, while Mollie charges it once per payment (run). 2. Real shipping costs are only filled in for orders placed in the last 30 days, so pre-orders keep the estimate (read). Revenue, VAT and stock comparison are right.                                                                                                                                                                                                                              |
| invoice       | Works                     | Each order has its own correct invoice (run). It does not say that the orders were paid together.                                                                                                                                                                                                                                                                                                                                                                                                 |
| heo           | Works                     | Waiting units and orders are found per shipment (run). It knows an expected date for backorders, but the shop does not use it (read).                                                                                                                                                                                                                                                                                                                                                             |
| bol.com       | Works, no change          | Units held for a combined order are reserved, so they are not offered on bol. It ignores webshop orders when they ship or are cancelled (read).                                                                                                                                                                                                                                                                                                                                                   |
| stock-checker | Works, no change          | Its instructions already say to count items that are set aside for orders (read).                                                                                                                                                                                                                                                                                                                                                                                                                 |

## Global Constraints

- The rules of each repo apply: `AGENTS.md` here, `CLAUDE.md` in every plugin (JSDoc on every function, small classes, dependencies injected). Tests first.
- Plugins are changed in `~/Documents/Projects/Order Sync/<plugin>`, each on its own branch. A path that contains `test` disappears from a plugin build, except `__tests__` and `*.spec.ts`.
- Pushing a version tag publishes the plugin. Pushing, publishing and deploying need the owner's yes, every time.
- A plugin must keep working when `metadata.shipment` or another plugin is missing.
- `metadata.shipment` is `{ number, count, ships_on, combined }`, extended here with `waits_for_stock?: boolean` and `moved_from?: string`.
- PostNL runs on its sandbox, heo on its test environment and bol on its demo.

## Decisions

| Question                                          | Decision                                                          | Why                                                                                    |
| ------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| When may an order ship?                           | When all its units are in stock and not needed for an older order | A release date is an expectation. heo already assumes that older orders go first       |
| Where does that rule live?                        | Only in the PostNL plugin                                         | Labels are made there, and it also covers bol orders                                   |
| Can the owner ship anyway?                        | Yes, after ticking a box                                          | Medusa's stock can lag behind what is on the shelf                                     |
| How is a letterbox and parcel order fulfilled?    | One fulfillment, through Medusa's `items_list` input              | One parcel and one label. Tried locally: both items shipped, no reservations left      |
| Which moment does a backorder without a date get? | A new moment `later`, after all dates                             | The shop does not know when, so it must not promise a date                             |
| Do customers get an email when a date moves?      | Yes, at most one a day per order                                  | Decided by the owner. heo can move dates every hour, so a daily job compares the dates |

## Status

Tasks 1 to 6 are built on the branch `split-shipping` of each repo. Nothing is pushed, published or deployed. What went differently:

- The joint run used the built plugins in a local Medusa with a fake PostNL and a mail catcher, instead of `dev/host` with PostNL's sandbox. A real sandbox label is still to be tried.
- Task 4 is a daily job (`medusa/src/jobs/release-dates.ts`, `src/utils/shipments/move-dates.ts`) that also emails the customer, instead of a subscriber.
- Added on the owner's request: all emails share one design that matches the website (`medusa/src/modules/smtp-notification/layout.ts`, `server/utils/supportEmail.ts`). The logo comes from `public/logo-email.png`, so the website must be live before the emails show it.

## Review Focus

1. Two orders wait for the same product and one unit arrives: only the oldest is ready (Task 2).
2. A label was bought but fulfilling failed: "Finish shipping" must not buy a second one (Task 2).
3. A product goes out of stock between choosing the shipping method and paying: the order keeps what the customer paid for (Task 3).
4. A date moves for an order that has already shipped or was cancelled: nothing changes (Task 4).
5. One of three split orders is cancelled: the fees of the three still add up to one payment fee (Task 5).

---

### Task 1: PostNL 0.1.3, the order total

Does not depend on split shipping, so it can be released first.

**Files:** Modify `postnl/src/postnl/order-loader.ts`. Test `postnl/src/postnl/__tests__/order-loader.unit.spec.ts`.

**Interfaces:** Produces the same `LabelOrder`, with a correct `total`.

- [x] **Step 1: Failing test.** Medusa only calculates `total` from full lines, so pin the fields:

```ts
it.each([
  'items.*',
  'items.tax_lines.*',
  'items.adjustments.*',
  'shipping_methods.*',
  'shipping_methods.tax_lines.*',
  'shipping_methods.adjustments.*'
])('loads %s, which Medusa needs to calculate the total', (field) => expect(LABEL_ORDER_FIELDS).toContain(field))
```

- [x] **Step 2:** `npm run test:unit` fails on six cases.
- [x] **Step 3:** Add the fields to `LABEL_ORDER_FIELDS`, with the reason as a comment. Keep `items.detail.*`.
- [x] **Step 4:** Tests pass. In `dev/host`, a parcel order of €84.75 starts with "Order total" insurance and `insuredCents` 8475, and one of €30 starts with it off.
- [x] **Step 5:** Commit "Read the real order total". After the owner's yes: `npm version patch`, push the tag, update the version in the backend.

### Task 2: PostNL 0.2.0, mixed and waiting orders

**Files:**

- Create: `postnl/src/postnl/stock-divider.ts`, `postnl/src/postnl/open-orders.ts`, `postnl/src/api/admin/postnl/ready/route.ts`, `postnl/src/admin/components/ready-orders.tsx`
- Modify: `medusa-shipper.ts`, `label-creator.ts`, `label-input.ts`, `label-defaults.ts` (all in `src/postnl/`), `src/api/admin/postnl/orders/[id]/route.ts`, `src/admin/widgets/postnl-label.tsx`, `src/admin/lib/label-form.ts`, `src/admin/routes/postnl/page.tsx`
- Test: `stock-divider`, `label-creator`, `medusa-shipper` in `src/postnl/__tests__/`

**Interfaces:**

- `StockDivider.divide(orders: OpenOrder[], stock: Map<string, number>): Map<string, MissingItem[]>`: per order id what is still missing; an empty list means ready.
- `OpenOrder = { id: string; created_at: string; lines: { title: string; needs: { inventory_item_id: string; quantity: number }[] }[] }`, `MissingItem = { title: string; quantity: number }`
- `GET /admin/postnl/ready` → `{ ready: OrderRow[]; waiting: (OrderRow & { missing: MissingItem[]; ships_on: string | null })[] }`, `OrderRow = { id: string; display_id: number }`
- `GET /admin/postnl/orders/:id` also returns `missing: MissingItem[]`
- The label request accepts `shipIncomplete?: boolean`

- [x] **Step 1: Failing tests for the divider.**

```ts
const order = (id: string, day: number, ...items: string[]): OpenOrder => ({
  id,
  created_at: `2027-01-0${day}T10:00:00Z`,
  lines: items.map((item) => ({title: item, needs: [{inventory_item_id: item, quantity: 1}]}))
})

it('gives the oldest order the unit that came in', () => {
  const missing = StockDivider.divide([order('new', 2, 'figure'), order('old', 1, 'figure')], new Map([['figure', 1]]))
  expect(missing.get('old')).toEqual([])
  expect(missing.get('new')).toEqual([{title: 'figure', quantity: 1}])
})

it('keeps a unit for an older order that still waits for something else', () => {
  const missing = StockDivider.divide(
    [order('held', 1, 'mug', 'figure'), order('new', 2, 'mug')],
    new Map([['mug', 1]])
  )
  expect(missing.get('held')).toEqual([{title: 'figure', quantity: 1}])
  expect(missing.get('new')).toEqual([{title: 'mug', quantity: 1}])
})
```

- [x] **Step 2:** Implement the divider: oldest first, every order takes the units it can get, stock below zero counts as zero.
- [x] **Step 3:** Implement `open-orders.ts`: orders with reservations, from the inventory module, as heo's `waiting-orders.ts` does. Lines without managed stock need nothing.
- [x] **Step 4: Failing tests for the label.** The check must come before the purchase:

```ts
it("buys no label while an item is missing", async () => {
  await expect(creator({ missing: [{ title: "Figure", quantity: 1 }] }).create("order_1", options)).rejects.toThrow("Not in stock yet: 1 × Figure")
  expect(labels.generate).not.toHaveBeenCalled()
})
it("buys it anyway when the owner says so", ...)       // shipIncomplete: true → generate called once
it("finishes a bought label without checking stock", ...) // existing label_created row → generate not called
```

- [x] **Step 5:** Implement. Leave `shipIncomplete` out of the stored `request`: `finishOptions` compares its keys exactly.
- [x] **Step 6: Mixed orders.** Test and write `asProfile(items, profileId)` in `medusa-shipper.ts`, which returns the order items with `variant.product.shipping_profile.id` set to `profileId`. When a profile differs from the shipping option's, `fulfil` passes the result as `items_list`. Load the item fields that Medusa's `create-fulfillment` reads (`requires_shipping`, `variant.manage_inventory`, `variant.inventory_items.required_quantity`, `variant.inventory_items.inventory.{id,title,sku}`). Other orders keep the normal route.
- [x] **Step 7:** The box on the order page lists what is missing, with a checkbox "Ship anyway"; the button stays off until it is ticked. The PostNL page gets the lists "Ready to ship" and "Waiting", with links to the orders.
- [x] **Step 8:** In `dev/host` with sandbox labels: a mixed order ships with one label; an order that waits is refused, then ships after ticking the box; receiving stock moves an order to "Ready to ship". Commit, and release as 0.2.0 after the owner's yes.

### Task 3: Backorders without a date (backend and website)

**Files:**

- Backend: first merge `origin/main` (finance 0.8.1). Modify `src/utils/shipments/{plan,cart,orders}.ts`, `src/workflows/complete-shipments.ts`, `src/admin/lib/shipment-card.ts`, `src/modules/smtp-notification/order-confirmation.ts`, and their tests
- Website: `shared/utils/shippingPlan.ts`, `app/composables/useShipmentTexts.ts`, `app/components/cart/shippingChoice.vue`, `app/components/order/purchase.vue`, `i18n/locales/*.json`, and their tests

**Interfaces:** `SHIPS_LATER = 'later'`; `PlannableItem` gets `inStock: boolean`; `metadata.shipment.waits_for_stock` is true and `ships_on` null for such a shipment. `whenOf(shipsOn, waitsForStock)`.

- [x] **Step 1: Failing tests.**

```ts
const backorder = {id: 'backorder', releaseDate: null, inStock: false}

it('ships an item without stock or date last', () => {
  expect(summary(split, [backorder, inStock, march])).toEqual(['now: stock', '2027-03-31: march', 'later: backorder'])
})
it('lets a dated item wait for a backorder, not the other way round', () => {
  expect(allowedMoments(march, [march, backorder])).toEqual(['2027-03-31', 'later'])
  expect(allowedMoments(backorder, [march, backorder])).toEqual(['later'])
})
```

- [x] **Step 2:** Implement. An item is in stock when its stock is not managed, or stock minus reservations covers the quantity in the cart; a line that is partly in stock waits as a whole. Compare moments with one function (`now`, dates, `later`), also in `dividePaidCart`, which sorts on text today.
- [x] **Step 3:** `dividePaidCart` keeps using what the shipping method remembers, so stock that sells out while the customer pays changes nothing. Pin that with a test.
- [x] **Step 4:** Website texts, in Dutch: shipment "Zodra alles op voorraad is", selector "Zending zodra het op voorraad is", item "Op nabestelling", and together "We bewaren alles tot het laatste artikel op voorraad is." Same meaning in English and in formal German.
- [x] **Step 5:** Admin card and email say "Ship once everything is in stock" and "zodra alles op voorraad is". Full checks in both repos, a click-through of a cart with one item in stock and one on backorder, then commit.

### Task 4: Moved release dates (backend)

**Files:** Create `src/subscribers/release-date-moved.ts`, `src/utils/shipments/move-date.ts` and `src/utils/shipments/__tests__/move-date.unit.spec.ts`. Modify `src/admin/lib/shipment-card.ts`.

**Interfaces:** `moveShipmentDate(order: { metadata; items: { id; product_id; metadata }[] }, productId: string, releaseDate: string): { metadata; items: { id; metadata }[] } | null`. Null means nothing to change.

- [x] **Step 1: Failing tests:** `ships_on` becomes the latest date in the order; `moved_from` keeps the first date that was promised, also after a second move; an earlier date moves it forward; the same date returns null; other metadata is untouched.
- [x] **Step 2:** The subscriber listens to `product.updated`, so it covers heo and changes by hand. It reads the date, stops when there is none or it has passed, finds open orders through the reservations of the product's variants, and saves with `updateOrders` and `updateOrderLineItems`. Shipped and cancelled orders have no reservations and stay as they are. A failure is logged per order.
- [x] **Step 3:** The card says "Moved from 31 January 2027". The customer's order page follows by itself, because it reads `ships_on`.
- [x] **Step 4:** Change a date in the local admin, look at both order pages of a split order, commit. Remove the entry about old dates from `docs/known-issues.md`.

### Task 5: Finance 0.9.0

**Files:** Modify `finance/src/finance/sales/{order-sale-mapper,sale-costs,shipping-resolver,sale-scanner}.ts` and their tests.

**Interfaces:** `SaleOrder` gets `payment_part: { number: number; count: number }`, `{ number: 1, count: 1 }` without `metadata.shipment`. `ShippingResolver.shippedSince(date: Date): Promise<string[]>` returns order ids.

- [x] **Step 1: Failing tests.** With a fixed fee of €0.32, the orders 1, 2 and 3 of 3 get 0.11, 0.11 and 0.10; an ordinary order gets 0.32; a bol order gets 0. The percentage still counts over each order's own total.
- [x] **Step 2:** `CentSplitter.split(fixed, Array(count).fill(1))[number - 1]` replaces the fixed fee. A cancelled order gives back its own part, as the existing reversal already does.
- [x] **Step 3: Failing test for the scanner:** a sale of 200 days ago whose parcel shipped yesterday gets its real shipping cost. Then select on the date the parcel shipped (last 30 days) instead of the date of the sale.
- [x] **Step 4:** Run `finance-sales` in `dev/host`, commit, release after the owner's yes. Sales that were already recorded keep their numbers.
- [ ] **Step 5 (owner):** Set "Free shipping from" to 100 in the finance settings, or the repricer ignores shipping costs on expensive products.

### Task 6: Invoice 0.2.0

**Files:** Modify `invoice/src/invoice/{order-loader,invoice-builder,types}.ts` and tests.

**Interfaces:** `InvoiceOrder` gets `paid_with?: number[]`, the numbers of the other orders with the same cart, from the `order_cart` link.

- [x] **Step 1: Failing test:** order 21 with shipment 1 of 2 and `paid_with: [22]` has the note `Zending 1 van 2, in één keer betaald met bestelling #22`. Without `metadata.shipment`, or with a count of 1, there is no note.
- [x] **Step 2:** Implement, print orders with 2 and 3 shipments in `dev/host`, commit, release after the owner's yes.

### Task 7 (optional): heo 0.5.0, expected dates for backorders

Turns "zodra het op voorraad is" into a date where heo has one. Useful once Task 3 runs.

**Files:** heo: `src/heo/availability/{planner,applier,types}.ts`, follow model and a migration. Backend: `toPlannable` in `src/utils/shipments/cart.ts`.

- [ ] **Step 1:** heo writes the end of the month of its `eta` to the product metadata `expected_date`, for products that it follows, that are on backorder and have no own stock. It clears the date when stock arrives. Not in `preorder_release_date`: that would turn the product into a pre-order in the shop, on bol and in the Google feed.
- [ ] **Step 2:** The backend uses `expected_date` as the moment of an item that is not in stock, and `later` when there is none or it has passed.
- [ ] **Step 3:** Tests in both repos, a run against heo's test environment, commit.

### Task 8: Together, and going live

- [ ] **Step 1:** Update the plugin versions in the backend on `split-shipping`. Run all backend tests and the type check.
- [x] **Step 2:** One run in `dev/host`: a cart with an item in stock, a pre-order and a backorder, split in three and paid once. Move the release date, receive the stock through a finance buy order, and make the labels. Check that every order becomes ready at the right moment, the invoices add up to the payment, and finance counts one payment fee.
- [ ] **Step 3:** Go live in this order, each step after the owner's yes: PostNL 0.2.0 (it also works with today's shop), then the backend with the other plugins, then the website.
- [ ] **Step 4:** One real split order of a small amount: payment, both emails, one label, invoice, and a refund of one of the two orders.

**Must be done before split shipping goes live:** Tasks 1, 2, 3 and 8. Task 4 is needed before the first release date moves. Tasks 5 and 6 can follow later, Task 7 is optional.
