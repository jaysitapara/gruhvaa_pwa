# Gruhvaa Interior

One Next.js 16 application (App Router, TypeScript) containing:

- **User app** — an installable PWA at `/`.
- **Studio admin** — at `/admin`.

Both use one MongoDB database, one authentication system and one design system. The design system's tokens are taken from gruhvaainterior.vercel.app.

## Stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 (Route Handlers + Server Actions), React 19 |
| UI | Tailwind CSS v4, shadcn-style components on Radix, Motion, Lucide icons |
| Data | Mongoose 9 on MongoDB Atlas |
| Validation | Zod 4, React Hook Form |
| Auth | Random opaque session tokens (SHA-256 hashed in MongoDB), bcrypt for admin passwords |
| Images | Local disk (`uploads/`), served by `/uploads/*` and resized by Next’s image optimiser |
| Reports | `@react-pdf/renderer` |

## Quick start

```bash
cp .env.example .env.local      # fill in MONGODB_URI and ADMIN_SEED_*
npm install
npm run seed:admin              # creates the first admin from ADMIN_SEED_* (then remove the password from env)
npm run import:json -- ./JSON-data            # preview the existing library files
npm run import:json -- ./JSON-data --commit   # import them
npm run dev
```

- User app: http://localhost:3000
- Admin: http://localhost:3000/admin

## Authentication

- **Users** sign in with their mobile number; there is no OTP. A new number continues to registration (name, address, city).
  - Security note: anyone who knows a registered number can sign in as that user. Login is rate-limited per IP and per number. Add an OTP or another verification step before storing anything sensitive.
- **Admins** sign in with email and password.
  - Passwords are hashed with bcrypt (cost 12).
  - An account locks for 15 minutes after 5 failures.
  - Login is rate-limited per IP and per email.
- **Sessions** are random 256-bit tokens in httpOnly, SameSite=Lax cookies. Only their SHA-256 hash is stored in `sessions`, so they can be revoked, expire, and stop working when an account is disabled. No signing secret is required.
  - User sessions last 30 days; admin sessions last 12 hours.
  - The proxy (`src/proxy.ts`) only redirects early. Every page, action and API route re-checks the session and role server-side, and the role is never taken from the browser.

## Project layout

```
src/
  app/(auth)/login        welcome + mobile sign-in/registration
  app/(user)/…            home, explore, m/[module]/[submodule], item/[code], search, likes, profile
  app/admin/(auth)/login  admin sign in
  app/admin/(panel)/…     dashboard, modules, submodules, items, media, import, users, codes, branding, activity, account
  app/api/…               items paging, likes PDF, admin media/import/catalogue
  app/manifest.webmanifest, app/sw.js, app/icons/[variant]   dynamic PWA assets
  components/             ui (design system), layout, user, admin, media, shared
  lib/                    auth, db, cloudinary, import (format detection/validation), pdf, validation
  models/                 Mongoose schemas + explicit TS interfaces (models/types.ts)
  services/               business logic (catalog, likes, counters, media, import, branding, reports)
scripts/                  create-admin, import-json
docs/JSON_IMPORT_SCHEMA.md
```

## Collections

`users`, `admins`, `sessions`, `modules`, `submodules` (categories embedded), `items`, `media`, `likes`, `id_counters`, `json_imports`, `activity_logs`, `app_settings`, `rate_limits`.

Key indexes:

- `likes {user, item}` is unique.
- Display codes are unique.
- Slugs are unique among non-deleted records (partial index).
- Sessions and rate limits expire through TTL indexes.

## Key behaviours

- **Dynamic modules.** Modules, their custom fields, filters and icons are all data, so a new library needs no code change.
- **Display codes.** Codes such as `GS-01` are issued with atomic `$inc`, skip any collisions, and are never rewritten. Relationships always use ObjectIds.
- **Media safety.**
  - `media.usage` is tracked for every owner.
  - Deleting an image is refused while any module, submodule, item, variant or branding setting still references it.
  - Replacing an image keeps the same Media id, so every reference updates at once.
- **Soft delete.** Modules, submodules and items go to trash first. Items can be restored or purged.
- **PWA caching.**
  - Pages, `/api` and `/admin` are never cached.
  - Static assets use cache-first; images use stale-while-revalidate, capped at 300 entries.
  - An offline fallback page is precached.
  - A refresh prompt appears whenever a new build is deployed.

## Integrations that need credentials

| Integration | Variable | Without it |
|---|---|---|
| MongoDB Atlas | `MONGODB_URI` | The app cannot run. Branding falls back to defaults. |

Only MongoDB needs credentials. Images are stored on the server’s own disk; set `UPLOAD_DIR` to keep them outside the project folder.

## Deployment

Images are saved to local disk, so the app must run on a server with a **persistent disk**: a VPS, Docker with a volume, or Render/Railway with a disk. Serverless hosts such as Vercel lose files between deployments.

1. Create a MongoDB Atlas cluster (M10+ for production). Create a database user with `readWrite` on the `gruhvaa` database and restrict the network access list.
2. On the server: `npm ci && npm run build`, then run `npm start` behind a reverse proxy (nginx/Caddy) with HTTPS. Use a process manager (pm2/systemd) to keep it running.
3. Set the variables from `.env.example`, including `NEXT_PUBLIC_APP_URL` and optionally `UPLOAD_DIR`, a persistent folder outside the release directory.
4. Run `npm run seed:admin` to create the first admin.
5. Import the libraries from Admin → JSON Import, or run `npm run import:json -- ./JSON-data --commit`.

Security headers (HSTS, frame-ancestors none, nosniff, referrer policy) are set in `next.config.ts`. Admin and API responses are `private, no-store`.

### Backups

- Turn on Atlas continuous backup / point-in-time restore.
- Take a scheduled `mongodump` before large imports.
- Back up the `uploads/` folder (or `UPLOAD_DIR`) on a schedule, e.g. a nightly rsync or snapshot. It holds every image.
- `json_imports` records every import with checksums, so imports can be traced and safely re-run.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Development, production build, production server |
| `npm run typecheck` / `lint` | Quality checks |
| `npm run seed:admin` | Create the first admin, or reset an admin's password |
| `npm run import:json -- <dir> [--commit] [--update]` | Bulk JSON import (previews unless `--commit` is passed) |
