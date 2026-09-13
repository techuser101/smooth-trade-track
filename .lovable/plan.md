# Finish the SysTech customer MVP

Right now the app is one page with three example shops typed directly into the code. Accounts work, but nothing a customer does is saved: confirming an order just clears the basket, the delivery address is a placeholder, and there is no order history, receipt, or review.

This plan connects the app to the real data that already exists in the backend and adds the missing screens.

## What gets finished

1. **Real shops and products**
   The three shops and their products are already stored in the backend (Padaria Manobela, Mercado Verde, Cantina da Nona). The home page will read them from there instead of the copies typed into the page, so prices and stock stay in one place. Photos stay as they are, matched to each shop.

2. **Profile and delivery address**
   A new account page where the customer saves their name and phone number, and adds or edits delivery addresses (label, street, municipality, city) with one marked as the default. Checkout uses the default address instead of the "Casa · Kilamba" placeholder.

3. **Real orders**
   Confirming an order saves it: shop, items, quantities, subtotal, delivery fee, total, chosen payment (Multicaixa Express or cash on delivery), delivery address, phone, and a delivery confirmation code. Stock is checked before the order is accepted.

4. **Order history, tracking, and receipt**
   An orders page listing the customer's past and current orders with status. Opening one shows the tracking view (status steps, simple map view, confirmation code) and a full receipt with item lines, fees, total, and payment method.

5. **Review after delivery**
   Once an order is marked delivered, the customer can leave a star rating and comment for the shop. Reviews appear on the shop card.

6. **Sign-in flow tidy-up**
   Account and orders pages require sign-in; the header shows the signed-in customer with a sign-out option instead of a static account button.

## Payments

Multicaixa Express stays a selectable payment method recorded on the order and marked as pending. Real charging still needs the provider credentials and API documentation, which aren't available yet. Cash on delivery works end to end.

## Technical notes

- Split `src/routes/index.tsx` into a public catalog route plus `_authenticated/` routes for `account`, `orders`, and `orders/$orderId`; shared cart state moves to a small context provider mounted in `__root.tsx` (persisted to local storage).
- Public catalog reads (`merchants`, `products`, `reviews`) go through a public `createServerFn` using a publishable-key client, consumed via route loader + `ensureQueryData`/`useSuspenseQuery`.
- Order placement, profile, address, and review writes go through `createServerFn` with `requireSupabaseAuth`; `attachSupabaseAuth` is already registered in `src/start.ts`.
- One migration adds: a trigger to create a `profiles` row on sign-up, a stock-decrement on order placement, and a `merchants` rating/review-count refresh trigger from `reviews`. No table drops.
- Existing RLS covers all of this; `orders` status transitions past `placed` stay merchant/admin-side and remain out of scope for this customer MVP.

## Out of scope

Merchant dashboard, delivery-partner app, and platform admin — these were deferred from v1 and stay deferred.
