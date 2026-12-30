# Split shipping

## Why

A cart can hold items that arrive at different moments: in stock, a pre-order for March, a pre-order for December. The customer decides what ships as soon as it can and what waits to travel together. Medusa cannot add a shipment to an order later, and the shop's PostNL label, invoice and status all work per order.

## What the customer sees

- The choice only appears when the items in the cart become available at different moments ("moments": now, or a release date).
- Three choices: **everything together** (the default: no extra costs, everything waits for the last release), **everything as soon as possible** (one shipment per moment) and **choose myself** (per item: its own moment, or together with a later one). An item can never ship before its own release.
- Every shipment has its own shipping method and costs, and is free from €100 by itself. The progress bar is shown per shipment.
- One payment. Afterwards each shipment is an order with its own number, status, email and page; the pages link to each other.

## What the shop sees

- **One order per shipment.** An order is one parcel, so one label, one invoice, one status, one refund.
- A card at the top of the order page in the admin: "Shipment 1 of 2" with links to the orders that were paid together, and "Hold until 31 December 2027" with the items being waited for when items were combined.
- Refunding or cancelling one order only refunds that order.

## Approaches

1. **One order per shipment, one payment (chosen).** Everything that works per order keeps working. Needs our own step to turn a paid cart into orders.
2. One order with several shipping methods. Medusa supports it, but the PostNL plugin puts every unshipped item on one label with the first shipping method, and it stays unclear what belongs together.
3. Several carts and checkouts. No Medusa changes, but the customer pays several times.

## How it works

- `medusa/src/utils/shipments/plan.ts` divides the items over shipments. The choice is stored on the cart (`metadata.shipment_choice`), so new items follow it.
- `/store/carts/:id/shipping-plan` returns the shipments and saves the choice. `/shipping-plan/options` lists the shipping options with prices per shipment, `/shipping-plan/methods` sets one method per shipment. Without a body it calculates the prices again, which the website does right before paying.
- `/store/carts/:id/complete-shipments` turns the paid cart into orders. All orders are linked to the cart, which is how they find each other. Calling it again returns the same orders.
- Every order gets its own payment record for its own amount, all pointing to the same Mollie payment.
- Mollie's webhook would let Medusa make one order out of the whole cart. Our Mollie provider keeps webhooks away from Medusa's own handler, and our own subscriber makes the orders.
- The Mollie plugin refunded the whole payment whatever amount was asked. Our provider refunds the amount that was asked.
- Medusa refuses a cart with both letterbox and parcel products once it has been paid, because the parcel method does not match the letterbox profile. Our own completion accepts it: the website already picks a parcel for those.
