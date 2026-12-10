# 0002 One account per person, and trade rules that fit farm trade

Date: 2026-11-16

The first rebuild copied the PHP version's shape: a fixed role per account (buyer or supplier) and a generic shop flow. Reviewing it against how farm trade works in Zimbabwe showed gaps that are cheap to fix before real users arrive and expensive after.

## Decisions

1. **One account, optional shop.** `Role` is now MEMBER or ADMIN. Selling is a shop on the account (`shopStatus`: NONE, PENDING, ACTIVE, SUSPENDED). A farmer who sells maize and buys fertiliser uses one account. Admins approve shops, not people; suspending a shop leaves buying alone. The migration turned every old supplier into a member with a shop in the same approval state.
2. **Orders cannot hang forever.** `Order.statusAt` records the last change. Orders the supplier never answers, and delivery quotes the buyer never answers, are cancelled after 48 hours with stock put back. Delivered orders complete after 7 days unless a problem is reported. `src/lib/sweep.ts` does this from a daily Vercel cron and, at most every 10 minutes, after order pages load.
3. **Payment is recorded when it happens.** The supplier marks money received; the buyer can give an EcoCash or bank reference. Cash orders count as paid when the buyer confirms receipt. Suppliers set their EcoCash and bank details once; buyers see them after the order is accepted.
4. **Delivery is priced.** Buyers choose delivery or collection per supplier at checkout. Suppliers can add a delivery fee when accepting; the order then waits in QUOTED until the buyer approves it.
5. **Disputes.** Buyers can report a problem from dispatch until 7 days after completion. It stops automatic completion. An admin decides: refund the buyer (order cancelled, supplier refunds if already paid) or release to the supplier.
6. **Bulk prices and ZiG.** Up to 3 lower prices for bigger quantities per product. Products are priced in USD or ZiG; carts and orders never add the two together (one order per supplier per currency).
7. **Search.** Postgres full-text search with English stemming over name and description, plus category and shop names, ranked. Expression GIN index in migration `20261116091000_product_search`.
8. **Account recovery and alerts by phone.** Six digit codes (HMAC stored, 15 minutes, 5 tries) for password reset and phone checks. Important order events go out by SMS or WhatsApp and email through an outbox table with retries. Providers: Twilio (SMS, WhatsApp) and Resend (email), switched on by environment variables. Without them, development prints messages to the server log and production marks them skipped.

## Not done

Online payments (EcoCash or card through a payment provider), WhatsApp message templates (needed by WhatsApp for messages sent more than 24 hours after the person last wrote), two-step sign in for admins.
