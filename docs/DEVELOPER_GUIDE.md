# Developer guide

## Layout

- `src/app` pages. Public: `/`, `/market`, `/p/[id]`, `/s/[id]`, `/sell/join`, `/how-it-works`, `/forgot`, `/reset`. Every member: `/cart`, `/checkout`, `/orders`, `/messages`, `/notifications`, `/account`. Members with a shop: `/sell/(dash)/*`. Admin: `/admin/*`. Cron: `/api/cron/sweep`.
- `src/actions` server actions. Every action starts with `requireUser()`, `requireShop()`, `requireBuyer()` or `requireAdmin()` and then checks ownership; never trust the page that rendered the form. Only export actions from these files: every export of a `"use server"` file can be called from the browser.
- `src/lib`:
  - `orderflow.ts` who may move an order to which status, labels, and the timing rules (48 hour expiry, 7 day auto completion, 7 day dispute window). Pure, unit tested.
  - `orderops.ts` `applyStatus`, the one place an order changes status (guarded update, restock on cancel, history line).
  - `sweep.ts` automatic expiry and completion, retries failed messages.
  - `pricing.ts` bulk price tiers. `money.ts` cents, USD and ZiG, totals per currency.
  - `catalog.ts` `LIVE` (what the public may see: published product, active account, active shop) and market search. `search.ts` / `tsquery.ts` full-text search.
  - `messaging.ts` outbox and providers. `notify.ts` in-app notifications, with `alert: true` also SMS/WhatsApp and email. `codes.ts` one-time codes.
- `src/components` UI. Client components (`"use client"`) are small: gallery, quantity picker, forms using `useActionState`, chat refresh.
- `prisma/schema.prisma` data model. Money is integer cents in the product's currency.

## Accounts

One account per person. `role` is MEMBER or ADMIN. Selling is a shop on the account: `shopStatus` NONE, PENDING (waiting for an admin), ACTIVE, SUSPENDED. `status` (ACTIVE or SUSPENDED) is the whole account. Admins cannot buy or sell.

## Orders

```
PENDING --supplier accepts, no fee--> CONFIRMED --> PACKED --> SHIPPED --> DELIVERED --> COMPLETED
PENDING --supplier accepts with a delivery fee--> QUOTED --buyer approves--> CONFIRMED
PENDING / QUOTED / CONFIRMED / PACKED --> CANCELLED (stock goes back)
```

One order per supplier and currency at checkout, each with DELIVERY or COLLECTION. For collection, SHIPPED reads "Ready to collect" and DELIVERED reads "Collected". `statusAt` drives the automatic rules in `sweep.ts`. An open dispute stops automatic completion.

## Messages (SMS, WhatsApp, email)

Everything goes through the `Outbox` table, then `flushOutbox` sends it after the response (`after()`), so a slow provider never slows a page. Admins see the outbox at `/admin/outbox` (codes are masked there).

| Variable | Purpose |
| --- | --- |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | SMS or WhatsApp sender |
| `PHONE_CHANNEL` | `sms` (default) or `whatsapp` |
| `RESEND_API_KEY`, `EMAIL_FROM` | Email (Resend is on the Vercel Marketplace) |
| `MESSAGES_LOG_ONLY=1` | Print messages to the log even in a production build (tests only) |

Without providers: development prints messages (including codes) to the server log; production marks them SKIPPED and `/forgot` tells people to contact support.

## Rules

- No inline `style=` attributes and no `next/image`: the CSP blocks inline styles in production.
- No em or en dashes in UI text, docs or comments. Use "-", commas or full stops.
- Pin exact dependency versions.
- New database changes go through `corepack pnpm db:migrate --name <change>`. Never reset a shared database. The full-text index lives only in SQL (Prisma cannot describe expression indexes); if you change the search expression, change `search.ts` and add a migration together.

## Tables

User (with shop settings), Session (hashed tokens), Category (two levels), Product, PriceTier, CartItem, Order, OrderItem (price snapshot), OrderEvent (history), Dispute, Review (one per product per order), Message, Notification, VerificationCode (HMAC of the code), Outbox, AuditLog, RateLimit.

## Deploy (Vercel)

1. Add the Neon Postgres and Vercel Blob integrations (they set `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BLOB_READ_WRITE_TOKEN`). Add Resend for email.
2. Set `APP_SECRET` (openssl rand -base64 32), `SITE_URL` (https origin) and `CRON_SECRET` (openssl rand -base64 32). Add the Twilio variables for SMS or WhatsApp.
3. `vercel deploy --prod`. The build runs migrations first, and `vercel.json` schedules the daily sweep.
4. Create the first admin with `admin:create` against the production database.
