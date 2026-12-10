# Security

- Passwords: argon2id (OWASP baseline), minimum 12 characters, common passwords refused. Unknown emails still run a hash so timing does not reveal accounts.
- Sessions: random 256-bit token in an httpOnly, SameSite=Lax cookie (`__Host-` prefixed over https); only its SHA-256 is stored. Idle and absolute expiry, shorter for admins. Changing a password signs out other devices; suspending a user deletes their sessions.
- Access control: `proxy.ts` redirects signed-out visitors early, but every page and server action checks role, shop status and ownership itself. Helpers that are not actions never live in `"use server"` files, because every export there can be called from the browser.
- Password reset: six digit code by SMS/WhatsApp and email, stored only as an HMAC with `APP_SECRET`, 15 minutes, 5 wrong tries kill it, one live code per person. The request page behaves the same for unknown accounts, so it does not reveal who has an account. A reset signs out every device. Codes are masked in the admin outbox view.
- Cron: `/api/cron/sweep` needs `Authorization: Bearer $CRON_SECRET` (compared in constant time).
- Rate limits in Postgres: sign in (per IP and per email), sign up, reset requests (per IP and per email or phone), code checks, phone codes, messages, uploads, password changes.
- Uploads: type and size checked, re-encoded to WebP with sharp (strips EXIF and GPS), random names, served with nosniff.
- Headers: per-request nonce CSP with strict-dynamic, HSTS, frame-ancestors none, nosniff, strict referrer policy.
- Orders: stock decrement is conditional inside a transaction; status changes check the current status so two people cannot move an order at once.
- Audit log: sign ins, sign ups, resets, shop applications, orders, status changes, payments, disputes and all admin actions, with IP.

Not done yet: two-step sign in for admins, email address verification.
