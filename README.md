# VakeelNow — Full-stack demo MVP v0.1.0

A working private legal-office collaboration demonstration. This is a **local-development prototype for synthetic data**. It does not provide actual legal services, live marketplace matching, payment processing or government/Bar Council clearance.

## Run the web application (Windows / macOS / Linux)

**Requirement: Node.js 24 or later.** No npm packages, external APIs or database installation are required.

Extract the ZIP, open the VakeelNow-MVP folder and run:

```sh
npm start
```

Alternatively double-click START-WINDOWS.cmd. Open **http://localhost:3000**. The server listens on 127.0.0.1 by default. Leave the terminal running. Use a private browser window for switching between roles if you want concurrent sessions.

### Synthetic accounts

Password for all roles: `DemoOnly@123`

| Role | Email |
|---|---|
| Customer | client@vakeelnow.demo |
| Advocate | advocate@vakeelnow.demo |
| Admin | admin@vakeelnow.demo |
| Pending advocate | pending@vakeelnow.demo |
| Second office (customer) | other@vakeelnow.demo |
| Second office (advocate) | north@vakeelnow.demo |

These are seeded demo credentials, not genuine identities. Never expose this server publicly.

## Try the end-to-end workflow

1. Sign in as Customer. Create a Court-day assistance request, enter fictional case context and check consent.
2. Open the matter, add a synthetic text document and message.
3. Sign out; sign in as Advocate. From Matters, review the same request, check conflict/suitability and propose a scope.
4. Sign out; sign in as Customer. Review the scope, confirm it.
5. Sign in as Advocate, record completion. Client sees the updated timeline.
6. As customer submit a support concern; admin resolves it.
7. Admin can review the synthetic pending advocate and view request metadata/audit events. Admin cannot retrieve private matter details via the matter API.

The website is responsive and includes a PWA manifest and service worker. Browser installation is subject to platform support and secure-origin requirements. The service worker caches static assets only, not authenticated API data.

## Native mobile client (Flutter source)

The `mobile/` directory contains a Flutter/Dart Android/iOS application consuming the same REST backend, with customer and advocate flows. Flutter SDK and native toolchains are not available in the build workspace, so the source was not compiled or tested on a device. Native platform folders are generated with the SDK:

- Install Flutter SDK and Android Studio/Android SDK; for iOS use macOS with Xcode.
- Linux/macOS: `cd mobile && ./prepare-platforms.sh`
- Windows PowerShell: `cd mobile; ./prepare-platforms.ps1`
- Run `flutter analyze` and `flutter test` (a widget smoke test is included), and fix any SDK-specific issues. Run an emulator/simulator, and use `flutter run`.
- Backend must be running. Android Studio emulator uses `http://10.0.2.2:3000`, iOS simulator uses `http://127.0.0.1:3000`. Override with `flutter run --dart-define=API_BASE=http://10.0.2.2:3000`.
- For local HTTP, Android debug-only manifest needs INTERNET permission and a debug-only cleartext allowance if required by your SDK. iOS simulator may require a development-only local-network/ATS exception. Do not broadly disable transport security for release builds. Use HTTPS for an actual deployed client.
- The native app stores the demo bearer token only in memory. The web console is the primary admin UI.

### Optional Docker

```sh
docker compose up --build
```

Docker is not installed in the build workspace, so the container configuration is supplied but untested. The compose mapping is loopback-only. Never publish seeded demo accounts or local HTTP to the internet.

## Tests

```sh
npm run check
npm test
```

Seven automated integration tests cover authentication/session revocation, full matter lifecycle, access-control isolation, validation and cross-origin rejection, synthetic-document restrictions, verification/support resolution, web asset serving, and persistent data after restart.

## Architecture

- `server/`: Node.js HTTP JSON API, SQLite schema, scrypt password hashing, expiring hashed session tokens, role/office checks, audited transitions.
- `web/`: responsive website, customer portal, advocate portal, admin console and PWA.
- `mobile/`: Flutter client source and native scaffold generation scripts.
- `tests/`: HTTP integration tests.
- `docs/API.md`: endpoint contract.
- `docs/DELIVERY.md`: verification and limitations.

The original plan recommended Fastify/PostgreSQL. For this runnable demo the implementation deliberately uses Node's built-in HTTP and SQLite to eliminate external dependencies. Move to PostgreSQL, a migration framework and typed validation before a production deployment.

## Reset development data

Stop the server and delete the `data/` folder (only the local demo database). It will recreate on next start. This destroys all current demo requests and sessions.

## Production gates (not implemented)

No live advocate marketplace, automatic dispatch, public advocate profiles, referral/commission arrangements, payment collection, legal guarantee, actual Bar Council verification, identity/KYC, real file upload, real-time push notifications, OTP, external AI or court integrations. Obtain qualified legal advice and approve the actual revenue and engagement models before enabling any such features. Complete legal/privacy notices, agreements, data deletion and retention, policy enforcement, secure production authentication, TLS, encrypted storage, backups, least privilege, security review, and mobile QA before real-user use.

## Repository structure: local MVP and hosted demo

The repository preserves both implementations, including all authored application source, database schemas, tests, and platform scaffolding scripts.

| Folder | Purpose |
|---|---|
| `server/` | Local Node.js HTTP backend and SQLite database |
| `web/` | Responsive PWA, client/advocate portals, and admin console |
| `mobile/` | Flutter Android/iOS application source |
| `tests/` | Local API integration tests |
| `live-demo/` | Hosted Worker backend, D1 migration, installable PWA, and hosted-demo integration tests |
| `docs/` | API contracts, delivery notes and test results |

Run both implementations’ checks and integration tests:

```sh
npm run check:all
npm run test:all
```

See [live-demo/README.md](live-demo/README.md) for the hosted version. The hosted project-specific identity is deliberately not included; the source uses the same D1 binding configuration and has a reproducible build. No production secrets, live records or legal approval documents are included.
