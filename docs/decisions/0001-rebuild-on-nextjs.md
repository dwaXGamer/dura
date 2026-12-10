# 0001 Rebuild on Next.js and Postgres

Date: 2026-11-15

The PHP version had about 150 scripts with duplicated logic, debug pages in the web root, default admin passwords in SQL files and no tests. We rebuilt it on the same stack as our other products (Next.js, Prisma, Postgres, Vercel) so it is fast, secure by default and easy to maintain.

Kept: the three roles, categories, the order statuses, reviews, messages, notifications, supplier approval.
Dropped: the "agricultural intelligence" and market price widgets, because they showed simulated data. They can come back when there is a real data source.
Changed: one order per supplier per checkout, payment is always made to the supplier (no online payments yet), money stored in cents.
