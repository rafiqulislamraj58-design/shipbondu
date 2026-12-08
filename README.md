# ShipBondhu

A Bangla-first hyperlocal service request marketplace, starting with a controlled pilot in Gazipur.

## Stack

- Next.js 16 + React
- TypeScript
- Tailwind CSS
- Supabase Auth + PostgreSQL + Storage
- In-app notifications

## Local setup

1. Install Node.js LTS.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env.local` and add your own Supabase project values.
4. Configure Google OAuth in Supabase and add the local callback URL:

   `http://localhost:3000/auth/callback`

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open `http://localhost:3000`.

## Environment variables

See `.env.example`. Never commit `.env.local`, service-role keys, database passwords, OAuth secrets, or bot credentials.

## Important security notes

- Keep `SUPABASE_SERVICE_ROLE_KEY` server-side only.
- Never expose private service credentials in source files, README files, screenshots, or Git history.
- If a real credential was ever committed or shared, rotate it in the provider dashboard immediately.
- Keep the verification-docs storage bucket private.
- Test Row Level Security and private-address access with separate customer and provider accounts before any public pilot.

## Scripts

```bash
npm run dev
npm run lint
npm run build
npm start
```

## MVP principles

- No paid API dependency.
- No platform-held customer money.
- No SMS OTP or paid map API.
- In-app notifications are the primary notification experience.
- Keep the pilot limited to one area and one service category until demand is validated.
