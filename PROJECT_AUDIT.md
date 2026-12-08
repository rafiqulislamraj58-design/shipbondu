# ShipBondhu — Improvement & Audit Notes

## What changed

### UI / UX
- Rebuilt the public landing page with a polished responsive hero, clear primary actions, three-step explanation, trust/value sections, searchable provider directory, and cleaner provider cards.
- Reworked the navbar for desktop and mobile, including a more usable notification panel and read/unread actions.
- Added a consistent brand palette, spacing, focus states, reduced-motion support, responsive layout, and a branded footer.
- Improved page metadata and Open Graph defaults.
- No new paid UI library or icon dependency was added.

### Notifications
- Removed Telegram as a product dependency. The codebase has no Telegram bot or Telegram API integration.
- The existing database-backed in-app notification system remains the notification channel.

### Functional / security fixes
- Exact customer address is now hidden from matched providers until the customer selects them.
- Other matched providers no longer receive the customer's phone number after a different provider is selected.
- Provider dashboards only receive their own match row; customers can compare provider names, experience, rating, completed jobs, and offers.
- Customer can select only a provider who has submitted a quote.
- Provider matching and public directory now require phone verification as well as admin approval.
- Request creation validates budget values, future scheduled times, and field lengths.
- Provider responses are limited to the `notified` state to prevent repeated or stale responses.
- Critical status changes use conditional updates to reduce double-click / concurrent-tab race conditions.
- Cancellation is blocked after work has started.
- Provider onboarding validates list sizes and experience values before saving the profile phone.
- OAuth callback now redirects to the dashboard instead of returning the profile JSON endpoint.
- Health check no longer calls the Auth Admin list-users endpoint.
- Removed a credential-like value from the README and added a safe `.env.example`.

## Important security action

The original README contained a credential-like value. It has been removed from this archive. If that value was an actual Supabase password, API key, or other active secret, rotate it immediately in the Supabase dashboard. Removing it from the latest source does not erase it from your existing Git history or remote repository history. If it was committed, rewrite/purge the affected Git history after rotating the secret.

This archive intentionally excludes `.git`, `.next`, `node_modules`, and local environment files. Do not upload `.env.local`.

## Verification performed

- TypeScript/TSX syntax transpilation: passed for 30 source files.
- Full `npm run lint` and `npm run build`: not completed in this environment because dependency installation did not finish. Run both locally after `npm ci`.

## Existing integration assumptions / items requiring your Supabase project

The ZIP did not include a database schema or migrations. The app expects the existing Supabase tables and columns used by the source code. Before deployment, verify:
- RLS policies for profiles, providers, service_requests, request_matches, reviews, notifications, verifications, and storage.
- A unique constraint preventing duplicate request/provider match rows.
- Constraints/indexes preventing duplicate active assignments and duplicate reviews.
- The `profiles.phone_verified` column and its default value.
- The `verification-docs` bucket is private.
- The Supabase service-role key exists only in server-side environment variables.

The current code still uses its existing `service_requests` lifecycle (`open`, `matched`, `accepted`, `in_progress`, `completed`, `cancelled`). It does not yet implement the full SRS `submitted` → customer approval / dispute workflow or a complete payment-record screen. Those require a verified database schema and coordinated API/UI migration; they were not silently introduced because the database schema was not supplied.

## Run locally

```powershell
# 1. Extract the ZIP and open the project folder
cd .\shipbondhu

# 2. Copy the safe environment template
Copy-Item .env.example .env.local

# 3. Add your Supabase project URL, anon key and service-role key to .env.local

# 4. Install and verify
npm ci
npm run lint
npm run build

# 5. Start development
npm run dev
```

Open `http://localhost:3000`.
