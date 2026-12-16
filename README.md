# Gruhvaa

A room-by-room interior planning app for Gruhvaa's clients, plus the studio admin, in one Next.js 16 application (App Router, TypeScript).

- **Client app**: an installable PWA at `/`. Clients browse rooms, see the materials the studio recommends for each item type, shortlist items into "My Home", add notes, download a PDF, send the selection to the studio on WhatsApp, and request a consultation.
- **Studio admin**: at `/admin`. Staff manage rooms, item types, material guides, items and media, and review clients' shortlists and enquiries.

## Stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 (Route Handlers + Server Actions), React 19 |
| UI | Tailwind CSS v4, Radix-based components, Motion, Lucide icons |
| Data | Mongoose 9 on MongoDB (Atlas in production) |
| Validation | Zod 4, React Hook Form |
| Auth | Mobile sign-in (optional MSG91 OTP), opaque session tokens hashed in MongoDB, bcrypt admin passwords |
| Images | Storage adapter: local disk (development) or Cloudflare R2 (S3-compatible, production) |
| Reports | `@react-pdf/renderer` |

## Environment variables

Copy `.env.example` to `.env.local` for development. Set the same variables in Vercel → Project → Settings → Environment Variables for production.

| Variable | Required | Example / values | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_APP_URL` | yes | `https://gruhvaa.vercel.app` | Absolute links (share links, manifest, PDFs) |
| `MONGODB_URI` | yes | `mongodb+srv://…/gruhvaa` | Database |
| `MONGODB_DB` | no | `gruhvaa` | Database name (default `gruhvaa`) |
| `STORAGE_DRIVER` | no | `local` \| `s3` | `local` = `./uploads` (development only). Use `s3` on Vercel |
| `UPLOAD_DIR` | no | `./uploads` | Local driver folder |
| `S3_ENDPOINT` | with s3 | `https://<account-id>.r2.cloudflarestorage.com` | R2 S3 API endpoint |
| `S3_REGION` | no | `auto` | R2 uses `auto` |
| `S3_BUCKET` | with s3 | `gruhvaa-media` | Bucket name |
| `S3_ACCESS_KEY_ID` | with s3 | R2 API token key | Uploads and deletes |
| `S3_SECRET_ACCESS_KEY` | with s3 | R2 API token secret | Uploads and deletes |
| `S3_PUBLIC_URL` | with s3 | `https://media.gruhvaa.in` or `https://pub-xxxx.r2.dev` | Public base URL for images |
| `OTP_PROVIDER` | no | `none` \| `msg91` | `none` = mobile-number sign-in only (development default). Use `msg91` in production |
| `MSG91_AUTH_KEY` | with msg91 | MSG91 auth key | Sends the 6-digit code |
| `MSG91_TEMPLATE_ID` | with msg91 | DLT-approved OTP template id | SMS template |
| `ADMIN_SEED_NAME` / `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` | for `seed:admin` | — | First admin account. Remove the password afterwards |
| `ALLOWED_ORIGINS` | no | `gruhvaa.in` | Extra hosts trusted for Server Actions (custom domain, tunnels) |

## Run locally

```bash
cp .env.example .env.local                 # fill in the values
npm install
npm run seed:admin                         # first admin from ADMIN_SEED_*
npm run convert:guide -- <Module_Types_With_Material_Guidance.json> --write   # → JSON-data/rooms/gruhvaa-rooms.v1.json
npm run migrate:rooms -- --commit          # old libraries → inactive, new fields back-filled, branding updated
npm run import:json -- ./JSON-data/rooms --commit                            # 10 rooms, 96 common types, 10 Gruhvaa Picks
npm run dev
```

- Client app: http://localhost:3000
- Admin: http://localhost:3000/admin

Every script previews first. Run it without `--commit` / `--write` to see what would change. Converting and importing again never creates duplicates, because records are matched by slug and external id.

## Cloudflare R2 setup (image storage)

1. In Cloudflare, go to **R2** and create a bucket (e.g. `gruhvaa-media`).
2. Open the bucket's **Settings → Public access**. Connect a custom domain (recommended) or enable the `r2.dev` URL. That address is `S3_PUBLIC_URL`.
3. Open the bucket's **Settings → CORS policy** and allow the app to upload directly from the browser:
   ```json
   [{ "AllowedOrigins": ["https://<your-app-domain>", "http://localhost:3000"], "AllowedMethods": ["PUT", "GET", "HEAD"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 3600 }]
   ```
4. Go to **R2 → Manage R2 API tokens** and create a token with *Object Read & Write* on this bucket. Copy the Access Key ID, the Secret Access Key, and the S3 endpoint (`https://<account-id>.r2.cloudflarestorage.com`).
5. Set `STORAGE_DRIVER=s3` and the `S3_*` variables.

Uploads go straight from the browser to R2 with short-lived presigned URLs, so Vercel's 4.5 MB request limit doesn't apply. The server checks every uploaded file (type and size) before saving its record.

## MSG91 setup (OTP)

1. Create an MSG91 account and complete DLT registration (required for SMS in India).
2. Create an OTP template with a 6-digit variable and get it DLT-approved. Its id is `MSG91_TEMPLATE_ID`.
3. Copy the auth key from **API → Auth key** into `MSG91_AUTH_KEY`.
4. Set `OTP_PROVIDER=msg91`.

Codes are 6 digits and stored only as a hash. Each code expires after 5 minutes and is burned after 5 wrong attempts. Sending is limited to once every 30 seconds and 5 times an hour per number, plus a per-IP limit. With `OTP_PROVIDER=none`, clients sign in with their mobile number only, and the admin dashboard shows a warning.

## Deploy on Vercel + MongoDB Atlas

1. **Atlas**:
   - Create a cluster.
   - Create a database user with `readWrite` on `gruhvaa`.
   - Under Network Access, allow `0.0.0.0/0`, since Vercel has no fixed IPs.
   - Copy the `mongodb+srv://…` connection string.
2. **R2 and MSG91**: follow the two sections above.
3. **Vercel**:
   - Import the GitHub repository (framework: Next.js).
   - Add every variable from the table above, with `STORAGE_DRIVER=s3` and `OTP_PROVIDER=msg91`.
   - Deploy.
4. **Load data once into Atlas**: on your computer, put the Atlas `MONGODB_URI` in `.env.local`, then run:
   ```bash
   npm run seed:admin
   npm run migrate:rooms -- --commit
   npm run import:json -- ./JSON-data/rooms --commit
   ```
5. Open the site on your phone and install it ("Add to Home Screen").

Security headers (HSTS, frame-ancestors none, nosniff, referrer policy) are set in `next.config.ts`. Admin and API responses are `private, no-store`.

## Authentication

- **Clients** enter their mobile number.
  - With MSG91 they verify a 6-digit code; without it, they sign in with the number alone.
  - New numbers continue to registration (name, address, city).
- **Admins** sign in with email and password.
  - Passwords are hashed with bcrypt.
  - An account locks for 15 minutes after 5 failed attempts.
  - Login is rate-limited.
- **Sessions** are random 256-bit tokens in httpOnly cookies. Only their SHA-256 hash is stored, so they can be revoked, expire on schedule, and stop working when an account is disabled.
  - Clients stay signed in for 30 days and admins for 12 hours.
  - Every page, action and API route re-checks the session and role on the server.

## Collections

`users`, `admins`, `sessions`, `modules` (rooms), `submodules` (item types, with material guide and categories), `items`, `media`, `likes` (shortlist with note and status), `enquiries`, `selection_shares` (90-day TTL), `otp_codes` (5-minute TTL), `id_counters`, `json_imports`, `activity_logs`, `app_settings`, `rate_limits`, `pending_registrations`.

## Backups

- Turn on Atlas continuous backup / point-in-time restore. Take a `mongodump` before large imports.
- R2 keeps every uploaded image. Turn on bucket versioning or lifecycle rules if you want to recover deleted files.
- `json_imports` records every import with checksums, so imports can be traced and safely re-run.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Development, production build, production server |
| `npm run typecheck` / `lint` | Quality checks |
| `npm run seed:admin` | Create the first admin, or reset an admin's password |
| `npm run convert:guide -- <file> [--write]` | Convert the studio's material guide into `JSON-data/rooms` |
| `npm run migrate:rooms [-- --commit]` | Back-fill room fields, deactivate old libraries, update branding |
| `npm run import:json -- <dir> [--commit] [--update]` | Bulk JSON import (previews unless `--commit` is passed) |

The JSON format is documented in `docs/JSON_IMPORT_SCHEMA.md`.
