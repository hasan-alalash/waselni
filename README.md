# Waselni (وصلني)

Waselni is an Arabic ride-sharing platform for trips between cities in Syria. Drivers publish their trips and empty seats; passengers search, book a seat, chat with the driver in the app, and follow the driver's location on a map.

The project includes a mobile-first website, its API, and an Android app. The interface is in Arabic with a right-to-left (RTL) layout.

## Screenshots

These screenshots show the real website with demo data.

<p align="center">
  <img src="docs/screenshots/home-mobile.jpg" width="23%" alt="Home page on mobile" />
  <img src="docs/screenshots/home-banner-mobile.jpg" width="23%" alt="Promotional slide in the home page carousel" />
  <img src="docs/screenshots/results-mobile.jpg" width="23%" alt="Ride search results" />
  <img src="docs/screenshots/ride-mobile.jpg" width="23%" alt="Ride details with the driver and route map" />
</p>

<p align="center">
  <img src="docs/screenshots/home-desktop.jpg" width="48%" alt="Home page on desktop" />
  <img src="docs/screenshots/ride-desktop.jpg" width="48%" alt="Ride details on desktop" />
</p>

<p align="center">
  <img src="docs/screenshots/home-dark-mobile.jpg" width="23%" alt="Home page in dark mode" />
</p>

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Android app](#android-app)
- [Environment variables](#environment-variables)
- [Accounts and permissions](#accounts-and-permissions)
- [Pages](#pages)
- [API routes](#api-routes)
- [Data models](#data-models)
- [Security](#security)
- [Testing](#testing)
- [External services and images](#external-services-and-images)
- [Production setup](#production-setup)
- [License](#license)

## Features

### For passengers

- **Search:** find rides by full or partial city name, including stops along the route.
- **Filters and sorting:** filter by date, time of day, seats, price, women-only rides, verified drivers, and instant booking. Sort by departure time, price, driver rating, or seats.
- **Map view:** see search results on a map.
- **Ride details:** route map, driver card and reviews, a timeline with estimated times for each stop, and safety features.
- **Booking:** reserve one or more seats, or join the waiting list when a ride is full. Cancelling requires a reason, which is sent to the driver.
- **Questions:** ask the driver before booking. Answered questions are visible to everyone who views the ride.
- **Chat and live location:** message the driver and follow their location once the booking is accepted.
- **Ride alerts:** get a notification and an email when a ride is published on a chosen route, with an optional date.
- **Favorites:** save rides and follow drivers to hear about their new rides.
- **Reviews:** rate the driver after the ride, with optional scores for punctuality, driving, and cleanliness.
- **SOS button:** call 112 during a ride and send your location to the admins and, by text message, to your emergency contact.
- **Family tracking link:** share a ride through a link that needs no account, expires after the ride, and can be turned off.

### For drivers

- **Verification:** upload a driving licence and car details. Admin approval is required before publishing rides, and adds a "verified driver" badge.
- **Publishing:** enter the origin, destination, and stops by name or pick them on the map. If a typed place can't be found on the map, the ride is published with names only.
- **Scheduling:** set a departure time and optional arrival time, one-way or round trip, and weekly repetition for up to 52 rides.
- **Ride rules:** set seats, price, luggage limit, smoking, pets, and music.
- **Bookings:** accept requests manually or automatically, with a waiting list.
- **Women-only rides:** published by female drivers and bookable only by women.
- **Ride management:** edit, cancel with a reason, or complete a ride. Passengers are notified.
- **Live location:** share it with accepted passengers, starting three hours before departure.
- **Cancellation rate:** shown to passengers after three rides with bookings. Admin cancellations and rides without bookings don't count.

### For everyone

- Onboarding screens on the first visit.
- Sign-up with email and password or Google, plus Apple when configured.
- A profile with a photo, bio, city, and privacy settings for email and phone.
- A dashboard with completed rides, passengers, estimated income and spending, and charts for the last six months.
- An inbox with unread counts, read receipts, quick replies, retry for failed messages, and meeting points on a map.
- Trust badges for verified phone, verified licence, ride count, and join date.
- In-app notifications for bookings, ride changes, messages, live location, and driver verification.
- Blocking and reporting of other users.
- Cash payment to the driver. Electronic payment appears in the interface as "coming soon".
- Account deletion, a help page with a support form, a privacy policy, and terms of use.
- Light and dark themes.

### For admins

- **Overview:** totals, charts for the last 30 days, bookings by status, and the most published routes.
- **Users:** search, suspend, reactivate, promote, demote, confirm email addresses, revoke driver verification, and delete accounts.
- **Driver verification:** review requests and licence images.
- **Rides and bookings:** search, filter, and cancel, with a notification to affected passengers. Rides can also be deleted.
- **SOS alerts:** view the user's location and emergency contact, then close the alert.
- **Announcements:** publish a site-wide bar and optionally notify every user.
- **Home page carousel:** manage promotional slides, images, scheduling, and slide duration.
- **Support, reports, and reviews:** reply to support messages, resolve reports, remove reviews, and view blocks.
- **Activity log:** every admin action is recorded with the admin's name.

## Tech stack

| Area | Technology |
| --- | --- |
| Website and API | Next.js 16 (App Router), React 19, JavaScript |
| Android app | Expo SDK 58, Expo Router, React Native |
| Database | MongoDB with Mongoose |
| Authentication | JWT in an HttpOnly cookie on the web, Bearer tokens in the app, Auth.js for Google and Apple |
| Password hashing | bcryptjs |
| Styling | Tailwind CSS 4, a design system in `apps/web/app/globals.css`, IBM Plex Sans Arabic |
| Web maps | Leaflet with OpenStreetMap, Nominatim, and OSRM, or Stadia Maps |
| App maps | MapLibre |
| Realtime | Ably (optional), with polling as the fallback |
| Email | Nodemailer (SMTP) or Resend |
| Testing | Node.js test runner and Playwright |

## Project structure

This is a monorepo that uses npm workspaces.

```text
apps/
  web/                    Website and API
    app/
      api/                API routes
      components/         Shared UI: navigation, maps, charts, forms
      lib/                Authentication, security, email, storage, tracking
      models/             MongoDB models
      ...                 Pages, one folder per route
      globals.css         Design system
    public/               Icons, onboarding images, service worker
    tests/                Unit, integration, end-to-end, and load tests
    openapi.yaml          API documentation
  mobile/                 Android app
    src/app/              Screens
    src/components/       Shared components
    src/lib/              API client, chat, maps, tracking
    src/i18n/             Interface text
packages/
  shared/                 Validation, formatting, and geo code used by both apps
docs/                     Screenshots
```

## Getting started

You need Node.js 20 or later, npm, and a MongoDB database (local or MongoDB Atlas). Run every command from the repository root.

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Create the environment file:

   ```bash
   cp apps/web/.env.example apps/web/.env.local
   ```

3. Fill in the [required variables](#environment-variables) in `apps/web/.env.local`.

4. Start the development server, then open `http://localhost:3000`:

   ```bash
   npm run dev
   ```

To use another port, run `npm run dev -- --port 3001` and set `NEXTAUTH_URL` and `APP_ORIGIN` to the same port.

Restart the server after you change `.env.local` or any file in `apps/web/app/models`.

To run a production build:

```bash
npm run build
npm start
```

## Android app

The app is in `apps/mobile`. It uses the same server and database as the website. The API is documented in [`apps/web/openapi.yaml`](apps/web/openapi.yaml), which admins can also read at `/admin/api-docs`.

### Run it on your phone

1. Connect the phone and the computer to the same network, then start the website with `npm run dev`.
2. Copy `apps/mobile/.env.example` to `apps/mobile/.env.local` and set your computer's network address, for example `EXPO_PUBLIC_API_URL=http://192.168.1.10:3000`.
3. Run `npm run mobile`, then scan the QR code with **Expo Go**.

Google sign-in, push notifications, and maps don't work in Expo Go. They need a development build, which you install once. Run this from `apps/mobile`:

```bash
npx eas-cli@latest build --profile development --platform android
```

Before building, add an Android app with the package name `com.waselni.app` to your Firebase project, then download `google-services.json` to `apps/mobile/`. The file is not included in this repository.

### Build profiles

The profiles are defined in `apps/mobile/eas.json`. Set the `EXPO_PUBLIC_*` variables for each environment in the Expo dashboard.

| Profile | Purpose |
| --- | --- |
| `development` | Development APK |
| `preview` | APK for testers |
| `production` | Google Play release |

## Environment variables

Never commit `.env.local` or any secret. Changing `JWT_SECRET` signs everyone out.

### Required

| Variable | Description |
| --- | --- |
| `MONGO_URI` | Database connection string |
| `JWT_SECRET` | Session signing secret. Use at least 32 random characters in production |
| `NEXTAUTH_SECRET` | Auth.js secret. Use a different value of the same length |
| `NEXTAUTH_URL` | App URL, for example `http://localhost:3000` |
| `APP_ORIGIN` | Origin allowed to send requests that change data |

### Recommended for production

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_MAP_PROVIDER` / `NEXT_PUBLIC_STADIA_API_KEY` | Set the provider to `stadia` to use Stadia Maps for tiles, search, and routing. The key is needed only for origins you can't register with Stadia |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET` | Image storage in Cloudflare R2 |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Rate limits shared between server instances |
| `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_DSN` | Error reports in Sentry |

### Android app support

| Variable | Description |
| --- | --- |
| `GOOGLE_MOBILE_CLIENT_IDS` | Google client IDs for the app, separated by commas |
| `ANDROID_PACKAGE_NAME` / `ANDROID_CERT_SHA256` | Package name and signing key fingerprint for App Links |
| `MOBILE_MIN_VERSION` / `MOBILE_LATEST_VERSION` | Oldest supported version and latest version of the app |
| `EXPO_ACCESS_TOKEN` | Needed only if Enhanced Security for push notifications is on in the Expo project |

### Optional

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_REQUIRE_EMAIL_VERIFICATION` | `true` requires new users to confirm their email with a code. Any other value turns this off |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Google sign-in |
| `AUTH_APPLE_ID` / `AUTH_APPLE_SECRET` | Apple sign-in |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` | Email through SMTP |
| `RESEND_API_KEY` / `NOTIFICATION_FROM_EMAIL` | Email through Resend instead of SMTP |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` | Twilio account for phone verification and SOS messages |
| `TWILIO_WHATSAPP_FROM` | WhatsApp sender, for example `whatsapp:+14155238886` (the Twilio sandbox). WhatsApp is tried first |
| `TWILIO_WHATSAPP_OTP_TEMPLATE_SID` / `TWILIO_WHATSAPP_SOS_TEMPLATE_SID` | Approved WhatsApp templates for production. The code template uses `{{1}}` for the code. The SOS template uses `{{1}}` for the name, `{{2}}` for the route, and `{{3}}` for the links |
| `TWILIO_FROM_PHONE` | SMS sender, used when WhatsApp fails |
| `ABLY_API_KEY` | Realtime chat and live location. Without it, pages poll every 5 seconds |
| `NEXT_PUBLIC_POSTHOG_KEY` / `NEXT_PUBLIC_POSTHOG_REGION` | Usage analytics in PostHog (`eu` or `us`) |
| `NEXT_PUBLIC_SUPPORT_EMAIL` / `SUPPORT_EMAIL` | Public support address, and the address that receives copies of support messages |
| `NEXT_PUBLIC_MAP_TILE_URL` / `NEXT_PUBLIC_MAP_TILE_ATTRIBUTION` | A different map tile provider |
| `APP_TIMEZONE` | Time zone for statistics and time filters. The default is `Asia/Damascus` |
| `SENTRY_ORG` / `SENTRY_PROJECT` / `SENTRY_AUTH_TOKEN` | Source map upload during the build |
| `TEST_DATABASE_URI` | Separate database for integration tests |

### Email

Email is needed for password resets and verification codes. Without a provider, no email is sent; in development, codes are printed in the server terminal.

To use Gmail, turn on 2-Step Verification, create an app password, and set:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your-app-password
```

### Google sign-in

Add this redirect URI in Google Cloud. In production, replace the origin with your domain.

```text
http://localhost:3000/api/auth/callback/google
```

## Accounts and permissions

### Email verification

`NEXT_PUBLIC_REQUIRE_EMAIL_VERIFICATION` selects one of two modes:

- **Off:** users can use the app right away. They see a reminder that their email isn't confirmed and can ask an admin to confirm it.
- **On (`true`):** users receive a 6-digit code that is valid for 15 minutes and 5 attempts. They can't publish or book until they enter it at `/verify-email`.

Accounts created with Google or Apple count as confirmed.

### Passwords and gender

Changing or resetting a password signs out every other device. Gender can be set only once, because women-only rides depend on it.

### Admins

Set the first admin directly in the database:

```js
db.users.updateOne(
  { email: "admin@example.com" },
  { $set: { role: "admin", status: "active" } }
)
```

That admin can then create or promote others from the Users tab at `/admin`. Admins can't suspend, delete, or demote themselves, and the last active admin can't be removed.

## Pages

| Path | Description |
| --- | --- |
| `/` | Home page and quick search |
| `/onboarding` | Introduction for first-time visitors |
| `/login`, `/register` | Sign in and sign up |
| `/forgot-password`, `/reset-password`, `/change-password` | Password management |
| `/verify-email` | Email verification code |
| `/rides` | Ride search and results map |
| `/rides/[id]` | Ride details, booking, and live tracking |
| `/rides/create`, `/rides/[id]/edit` | Publish and edit a ride |
| `/my-rides` | Driver's rides |
| `/bookings` | Passenger's bookings |
| `/bookings/requests` | Booking requests received by a driver |
| `/bookings/[id]/chat` | Booking chat |
| `/messages` | Inbox |
| `/notifications` | Notifications |
| `/alerts` | Ride alerts |
| `/favorites` | Saved rides and followed drivers |
| `/dashboard` | User statistics |
| `/profile`, `/profile/delete` | Edit the profile and delete the account |
| `/users/[id]` | Public profile and reviews |
| `/driver-verification` | Driver verification request |
| `/track/[token]` | Public ride tracking for family |
| `/help` | FAQ and support form |
| `/privacy`, `/terms` | Privacy policy and terms of use |
| `/account-deletion` | Public account deletion guide, required by Google Play |
| `/admin`, `/admin/api-docs` | Admin panel and API documentation |

## API routes

See [`apps/web/openapi.yaml`](apps/web/openapi.yaml) for the request and response details of the routes that the Android app uses.

### Accounts

| Route | Purpose |
| --- | --- |
| `POST /api/register`, `/api/login`, `/api/logout` | Web accounts and sessions |
| `/api/auth/[...nextauth]`, `/api/auth/oauth-exchange` | Google and Apple sign-in |
| `/api/auth/forgot-password`, `reset-password`, `change-password` | Password management |
| `/api/auth/verify-email`, `resend-verification` | Email verification by code |
| `POST /api/auth/request-verification` | Ask an admin to confirm an email address |
| `GET/PATCH /api/profile`, `POST /api/profile/image` | Profile and photo |
| `POST/PUT /api/profile/phone-verification` | Send and confirm a phone code |
| `GET/PATCH /api/profile/notifications` | Push notification preferences |
| `POST/DELETE /api/account` | Email a deletion code, and delete the account |
| `/api/driver-verification`, `/api/driver-verification/document` | Verification request and licence image |
| `GET /api/dashboard` | User statistics |

### Rides and bookings

| Route | Purpose |
| --- | --- |
| `GET/POST /api/rides` | Search and publish rides |
| `GET/PATCH/DELETE /api/rides/[id]` | View, edit, cancel, or complete a ride |
| `GET /api/rides/my-rides` | Driver's rides |
| `GET /api/rides/price-estimate` | Suggested seat price |
| `GET /api/places` | Place suggestions |
| `GET/POST/DELETE /api/rides/[id]/location` | Driver's live location |
| `GET/POST /api/rides/[id]/questions`, `PATCH/DELETE /api/rides/[id]/questions/[questionId]` | Questions for the driver |
| `POST/DELETE /api/rides/[id]/share-link` | Create or turn off a tracking link |
| `GET /api/track/[token]` | Public tracking data |
| `POST /api/rides/[id]/sos` | SOS alert |
| `GET/POST /api/bookings`, `PATCH /api/bookings/[id]` | Bookings |
| `GET /api/bookings/requests` | Requests received by a driver |
| `GET/POST /api/ride-alerts`, `PATCH/DELETE /api/ride-alerts/[id]` | Ride alerts |
| `GET/POST/DELETE /api/favorites` | Saved rides and followed drivers |

### Messages and community

| Route | Purpose |
| --- | --- |
| `GET/POST /api/bookings/[id]/messages` | Booking chat |
| `GET /api/messages` | Conversations and unread count |
| `GET/PATCH /api/notifications` | Notifications |
| `GET /api/realtime/token` | Subscribe-only Ably token for permitted channels |
| `GET/POST /api/reviews`, `GET /api/reviews/pending` | Reviews, and rides waiting for one |
| `POST /api/reports` | Report a user |
| `GET /api/users/[id]`, `POST /api/users/[id]/block` | Public profile and blocking |
| `POST /api/support` | Contact support |
| `GET /api/announcements`, `GET /api/banners` | Announcements and home page slides |
| `GET /api/uploads/[name]` | Uploaded public images |

### Android app

| Route | Purpose |
| --- | --- |
| `POST /api/mobile/login`, `register`, `refresh`, `logout` | Token-based sessions |
| `POST /api/mobile/oauth/google` | Google sign-in with an ID token |
| `GET /api/mobile/config` | Supported versions and settings |
| `GET/DELETE /api/mobile/sessions` | Signed-in devices |
| `POST/DELETE /api/devices` | Register or remove a push token |
| `GET /.well-known/assetlinks.json` | Android App Links |

### Admin

| Route | Purpose |
| --- | --- |
| `/api/admin`, `/api/admin/users`, `/api/admin/rides`, `/api/admin/bookings` | Admin panel |
| `/api/admin/announcements` | Announcements |
| `/api/admin/banners`, `/api/admin/banners/image`, `/api/admin/banners/settings` | Home page carousel |
| `GET /api/docs` | Raw OpenAPI file |

## Data models

| Model | Contents |
| --- | --- |
| `User` | Account, role, status, gender, car, driver verification, rating, and privacy settings |
| `Ride` | Route, coordinates, stops, time, seats, price, rules, status, and live location |
| `Booking` | Passenger, ride, seats, status, and status history |
| `Message` | Chat messages and read times |
| `Notification` | User notifications |
| `Review` | Rating of one user by another after a ride |
| `Report`, `Block` | Reports and blocks |
| `RideAlert` | Ride alert for a route |
| `Favorite` | Saved ride or followed driver |
| `RideQuestion` | Passenger's question and the driver's answer |
| `TrackingLink` | Public tracking link, stored as a token hash |
| `SosAlert` | Emergency alert during a ride |
| `SupportTicket` | Support message and its status |
| `Announcement` | Site-wide announcement |
| `Banner` | Home page carousel slide |
| `SiteSetting` | General settings, such as slide duration |
| `ActivityLog` | Record of admin actions |
| `MobileSession` | App session for one device, stored with refresh token hashes |
| `DeviceToken` | Push token linked to an app session |
| `PushTicket` | Push receipts, used to find devices that removed the app |

## Security

- **Sessions:** cookies are `HttpOnly` and `SameSite=Strict`. Suspending or deleting an account, or changing its password, ends its sessions.
- **Cross-site requests:** the server checks `Origin` or `Referer` on cookie-based requests that change data.
- **Headers:** the Content Security Policy and other security headers are in `apps/web/next.config.mjs`. Add any new external domain there.
- **Rate limits:** they cover sign-in, sign-up, booking, uploads, email, admin actions, and location updates.
- **Uploads:** image type, size, and file signature are checked. Licence images are visible only to their owner and admins.
- **Live location:** visible to the driver, accepted passengers, and anyone with an active tracking link. It is erased when the ride is completed or cancelled.
- **Codes:** email codes are hashed, tied to one user and purpose, and limited to a few attempts.
- **Account deletion:** requires a typed confirmation phrase plus the password or an emailed code.
- **Secrets:** weak secrets are rejected in production.

## Testing

| Command | What it runs |
| --- | --- |
| `npm run lint` | ESLint for the website |
| `npm test` | Unit tests; no database needed |
| `npm run test:e2e` | Playwright tests on desktop and mobile sizes, with mock data |
| `npm run test:integration` | Concurrency tests against a real MongoDB database |
| `npm run lint:mobile` | ESLint for the Android app |
| `npm run test:mobile` | Unit tests for the Android app; no device needed |

Integration tests are skipped unless `TEST_DATABASE_URI` is set. Never point it at the production database.

```bash
# macOS or Linux
TEST_DATABASE_URI=mongodb://localhost:27017/waselni_test npm run test:integration
```

```powershell
# Windows PowerShell
$env:TEST_DATABASE_URI="mongodb://localhost:27017/waselni_test"
npm run test:integration
```

Manual load tests are in [`apps/web/tests/load`](apps/web/tests/load). GitHub Actions runs linting, unit tests, a dependency audit, the build, and integration tests on every push.

## External services and images

- **Maps:** the public OpenStreetMap, Nominatim, and OSRM servers aren't meant for heavy use. Use Stadia Maps or your own server in production.
- **Live tracking:** on the website, the driver must keep the ride page open and the screen on. The Android app keeps sharing while the screen is locked.
- **Onboarding photos:** from [Unsplash](https://unsplash.com), under the Unsplash License:
  - `road.jpg`: Daniel De Los Santos
  - `together.jpg`: Talles Alves
  - `highway.jpg`: kelvin balingit

## Production setup

Each optional service turns on only when its variables are set.

1. **Domain and hosting:** use Vercel or any Node.js host. Set `APP_ORIGIN` and `NEXTAUTH_URL` to your HTTPS domain, create new secrets, and update the OAuth redirect URIs.
2. **MongoDB Atlas:** choose a plan with backups (Flex, or M10 and above). Restrict access by IP address and give the app a user limited to one database.
3. **Daily backup:** `.github/workflows/backup.yml` copies the database to a separate R2 bucket. Add these GitHub Actions secrets: `MONGO_BACKUP_URI` (a read-only user), `R2_ACCOUNT_ID`, `R2_BACKUP_ACCESS_KEY_ID`, `R2_BACKUP_SECRET_ACCESS_KEY`, and `R2_BACKUP_BUCKET`. Add a lifecycle rule that deletes backups after 30 days.
4. **Cloudflare R2:** create a private bucket and an API key with Object Read & Write access to that bucket only. If you have local images, move `apps/web/public/uploads/*` to `uploads/` and `apps/web/storage/driver-documents/*` to `driver-documents/`, keeping the file names.
5. **Upstash Redis:** create a database and set its two variables.
6. **Sentry:** create a Next.js project and set the DSN. Reports go through `/monitoring` on your domain, without cookies, IP addresses, or session recordings.
7. **Stadia Maps:** register your domain and set `NEXT_PUBLIC_MAP_PROVIDER=stadia`. Commercial use needs a paid plan.
8. **PostHog:** set `NEXT_PUBLIC_POSTHOG_KEY`. Events go through `/ingest` on your domain and identify users by account ID only.
9. **Email and phone messages:** set up SMTP or Resend for email, and Twilio for phone verification and SOS messages.
10. **Google Play:** use `/privacy` as the privacy policy URL and `/account-deletion` as the account deletion URL. Have a lawyer review the legal pages before launch.
11. **Email verification:** decide whether to require it before launch.

## License

© 2026 Waselni. All rights reserved.

Developed by **Eng. Hasan Alalash**.
