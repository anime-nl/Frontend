# AnimeNL website

Webshop for anime merchandise (TCG, figures, plushies, keychains) for the Dutch market. Nuxt 4 + Nuxt UI frontend on a Medusa v2 store backend. Deployed with Nixpacks on a VPS running Coolify.

## Rules

1. **Everything must be tested.** New code comes with tests, and a bug fix starts with a test that fails without the fix. Test at the lowest level that proves the behavior (see [Testing](#testing)).
2. **Everything must be formatted.** Prettier is the only authority. Run `bun run format` before you finish; never hand-format or fight the formatter.
3. **Optimize for readability, not speed.** Prefer the obvious, boring solution with clear names and small functions. Only trade readability for performance in genuinely complex logic where the slowdown would be noticeable, and say why in a comment.
4. **No useless comments.** A comment must explain something the code cannot say by itself, such as why something is done or a non-obvious constraint. Never restate what the code does, and never leave commented-out code or change-log comments. If a comment feels necessary to explain _what_, rename or restructure instead.
5. **Bugs: note them, and fix them only when in scope.** If a bug is in the way of the task, fix it (with a test). If it is outside the task, do not fix it silently: add it to [docs/known-issues.md](docs/known-issues.md) and mention it in your answer.
6. **Functions get a TypeScript JSDoc comment.** Every function (composables, server utils, API route handlers, shared utils) gets a `/** */` block above it describing what it returns and documenting its parameters with `@param`/`@returns`. See `app/composables/useCategoryProducts.ts` for the expected format.

A task is done when `bun run check` passes (formatting, type check and all tests).

## Commands

Uses [Bun](https://bun.sh). Run everything from the repo root, via the scripts in `package.json`. `bunx vitest run --project <unit|nuxt|e2e>` runs a single test project (see [Testing](#testing)).

## Git workflow

- Every new feature or topic gets its own branch, created off `main`. When the user switches to a different topic, start a new branch instead of continuing on the current one.
- Commit proactively: a request that changes something gets a commit, and a follow-up fix or adjustment on the same topic gets a new commit on that branch (never an amend).
- A branch can be revisited later to continue the same feature, but never reopen (commit onto) a branch that has already been merged — start a new branch instead, even for closely related follow-up work.
- Push to the remote only when asked.
- `medusa/` is a git submodule with its own history. Medusa changes are committed and branched inside it (following that repo's conventions), then the submodule pointer is committed here. Never commit Medusa files to this repo.

## Layout

| Path                   | What lives there                                                                                   |
| ---------------------- | -------------------------------------------------------------------------------------------------- |
| `app/`                 | Nuxt app: `pages/`, `components/`, `assets/css/main.css`, `app.vue`                                |
| `server/api/`          | Nitro API routes. The browser never talks to Medusa; it calls these routes                         |
| `server/utils/`        | Server helpers such as `medusaFetch`                                                               |
| `shared/utils/`        | Code used by both app and server (for example the support form topics and validation)              |
| `test/`                | `unit/`, `nuxt/`, `e2e/` and `helpers/`. Tests never live next to source files                     |
| `i18n/locales/`        | Every text in Dutch, English and German                                                            |
| `medusa/`              | Git submodule of the production Medusa repo (`anime-nl/medusa-backend`). Not deployed with the app |
| `.devcontainer/`       | Local dev stack: Nuxt, Medusa, Postgres, Redis, SeaweedFS (S3), Mailpit (catches emails)           |
| `docs/known-issues.md` | Bugs and test debt that were found but not fixed yet                                               |

Pages are file-based routes (`app/pages/support/[topic].vue` is `/support/:topic`), so anything that is not a page must stay out of `app/pages/`.

## Conventions

- Vue: `<script setup lang="ts">`, Nuxt UI components (`UButton`, `UForm`, `UCard`, ...) and Tailwind classes. The theme ("Stickervel") is light only: colors and fonts are tokens in `app/assets/css/main.css` (`bg-azure`, `bg-mist`, `text-stock`, ...), the look of Nuxt UI components is set in `app/app.config.ts`. Use those instead of colors in a component.
- Component names follow their folder: `app/components/cart/line.vue` is `<CartLine>`. Texts come from `i18n/locales/{nl,en,de}.json`, always in all three.
- TypeScript: no `any` unless there is no alternative (and then say why). API routes and helpers are typed with `@medusajs/types`.
- Imports from `shared/utils` are explicit (`import {x} from '#shared/utils/support'`). Nuxt's auto-import missed one of the functions there.
- Environment variables are read in `nuxt.config.ts` with `process.env` at **build time**. On Coolify they must be available at build time, and changing one needs a redeploy. Add new ones to `.env.example`, `runtimeConfig` and the README.
- The Nuxt server reaches Medusa through `medusaFetch` and `MEDUSA_SERVER_URL`. The browser uses `MEDUSA_URL`. Inside the dev container these differ.
- Do not install dependencies without a reason that fits the task.

## Testing

Vitest, with three projects (`vitest.config.ts`):

- **`test/unit/`** (Node): pure logic and server helpers. Globals such as `$fetch` and `useRuntimeConfig` are stubbed with `vi.stubGlobal`. Fast, use this first.
- **`test/nuxt/`** (Nuxt environment): components and pages with `mountSuspended`. API calls are faked with `registerEndpoint`. Wait for async UI with `vi.waitFor`.
- **`test/e2e/`**: builds the real app with `setup()` from `@nuxt/test-utils/e2e` (about a minute per file). Use it for server routes and server-side rendering. `test/helpers/smtpSink.ts` is a fake SMTP server, so emails are tested for real without a mail service.

Test names describe behavior ("rejects a reason that belongs to another topic"), and one test checks one behavior.

## Products and lists

- Lists come from Medusa's own `/store/catalog/*` routes (`medusa/src/api/store/catalog`), through `/api/catalog/*`. They can filter and sort on price, stock, release month and series, which Medusa's standard product route cannot. Pages use `useCatalogList`.
- `shared/utils/shopSections.ts` is the only list of sections and subcategories. The menu, pages, search and sitemap follow it.
- Mature figures stay out of every list, count and page source until the visitor asks for them. Only the choice to keep them hidden is saved, never the choice to see them (`useMatureChoice`).
- Items that become available at different moments can be split over shipments (`medusa/src/utils/shipments`, `CartShippingChoice`). Every shipment has its own shipping costs and becomes its own order; the customer pays once. Complete a cart through `/store/carts/:id/complete-shipments`, never Medusa's own `/complete`, which makes one order of everything.
- Medusa decides whether shipping is free, with the shipping prices in its admin. The texts and the progress bar read the amount from there (`useFreeShipping`, `/api/free-shipping`). `DEFAULT_FREE_SHIPPING_FROM` in `shared/utils/shipping.ts` is only for when Medusa has no answer, or has no free shipping at all: then the texts have to change too.

## Support forms

`/support` lists four topics (orders, shipping, returns, payments). Each opens `/support/[topic]`, one form with topic-specific reasons, sent to `POST /api/support` and emailed to `info@animenl.nl` through SMTP (Mailpit locally, Brevo in production). Topics, reasons and validation live in `shared/utils/support.ts` and are shared by the form and the server.

## Shop facts

Use these in customer-facing copy; do not invent other policies.

- Dutch webshop, so EU rules apply: 14-day return period.
- Shipping takes 2 to 3 business days from when the order is placed.
- Shipping is free from €100 per shipment (items including VAT, after discounts).
- Items with different release dates can be kept until everything is in (one parcel, one time shipping costs) or split (shipping costs per shipment). The customer chooses before paying.
- Shipping costs of a pre-order can still change until it ships. When they go down, the customer gets the difference back.
- Returns: the customer pays for return shipping, and the item must be unused and in its original packaging.
- Payments go through Mollie: iDEAL, credit card and every other method Mollie supports.
- Support address: `info@animenl.nl`. Trustpilot: https://www.trustpilot.com/review/animenl.nl
