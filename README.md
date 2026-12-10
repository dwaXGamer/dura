# Dura

A marketplace that connects farmers and suppliers directly with buyers across Zimbabwe: fresh produce, grains, livestock, dairy, inputs and machinery.

Dura (Shona for granary) is the new name for E-Farm Zimbabwe. This is the rebuild of the original PHP/MySQL E-Farm (still in `~/Desktop/E-Farm`, untouched) on our standard stack.

## Stack

- Next.js 16 (App Router, server components, server actions), React 19, TypeScript strict
- Prisma 6 + PostgreSQL (Neon in production)
- Plain CSS design system in `src/app/globals.css` (no UI framework, tiny client JS)
- Images re-encoded to WebP with sharp; stored in Vercel Blob (or `.data/uploads` locally)
- Vitest (unit) and Playwright (end to end, against the production build)

## What it does

- **One account per person.** Everyone can buy. Anyone can also open a shop (approved by an admin before it goes public) and keep buying with the same account.
- **Buying**: full-text search (handles plurals) and filters by category and province, product pages with photos, bulk prices and reviews, cart split per supplier and currency (USD or ZiG), delivery or collection per supplier, payment to the supplier (cash, EcoCash, bank transfer) with the supplier's payment details shown once they accept, order tracking, reviews, messages, and reporting a problem.
- **Selling**: products with up to 6 photos, up to 3 bulk prices, stock and drafts, accepting orders with an optional delivery fee the buyer approves, marking payments received, reply to reviews, storefront, sales chart, shop settings (delivery, collection, payment details).
- **Admins**: approve or suspend shops and accounts, feature or suspend products, all orders, decide disputes, categories, hide reviews, sent messages, activity log.
- **Automatic rules**: unanswered orders and delivery quotes cancel after 48 hours (stock goes back), delivered orders complete after 7 days unless a problem is reported.
- **Alerts and recovery by phone**: new orders, delivery fees, dispatch and disputes go out by SMS or WhatsApp and email. Forgotten passwords are reset with a six digit code.

Stock goes down when an order is placed (safely, so two buyers cannot buy the last bag) and back up if an order is cancelled before it leaves. Design decisions: `docs/decisions/`.

## Run it locally

```bash
docker run -d --name efarm-pg -e POSTGRES_PASSWORD=localonly -p 127.0.0.1:55435:5432 postgres:17.6
docker exec efarm-pg psql -U postgres -c "CREATE ROLE efarm_app LOGIN CREATEDB PASSWORD 'app_local';" -c "CREATE DATABASE efarm OWNER efarm_app;"
cp .env.example .env            # then set APP_SECRET: openssl rand -base64 32
corepack pnpm install
corepack pnpm db:deploy
corepack pnpm db:seed-demo      # optional: demo accounts + the old site's test listings
corepack pnpm dev               # http://localhost:3300
```

Demo accounts (local only) use the password `demo password 2026`: `admin@demo.local`, `farm@demo.local` and `livestock@demo.local` (members with shops), `buyer@demo.local`.

Locally, SMS, WhatsApp and email messages (including reset codes) are printed in the terminal running `pnpm dev`.

Create a real admin with `ADMIN_EMAIL=... ADMIN_PASSWORD=... corepack pnpm admin:create`.

## Tests

```bash
corepack pnpm typecheck
corepack pnpm test       # unit
corepack pnpm test:e2e   # builds, then runs the full journey, password reset and sweep on a throwaway database
```

See `docs/DEVELOPER_GUIDE.md` and `docs/SECURITY.md`.
