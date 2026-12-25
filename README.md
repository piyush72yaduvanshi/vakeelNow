# VakeelNow — Full-stack demo MVP v0.1.0

A working private legal-office collaboration demonstration. This is a **local-development prototype for synthetic data**. It does not provide actual legal services, live marketplace matching, payment processing or government/Bar Council clearance.

## Run the web application (Windows / macOS / Linux)

**Requirement: Node.js 24 or later.** No npm packages, external APIs or database installation are required.

Clone this repository (or extract its ZIP), open the repository root and run:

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

The `mobile/` directory contains a Flutter/Dart Android/iOS application with customer and advocate flows. By default it uses an offline, in-memory fictional preview; use explicit API_BASE for the local synthetic REST backend. Offline role changes are simulated, not security boundaries. Flutter SDK and native toolchains are not available in the build workspace, so the source was not compiled or tested on a device. Native platform folders are generated with the SDK:

- Install Flutter SDK and Android Studio/Android SDK; for iOS use macOS with Xcode.
- Linux/macOS: `cd mobile && ./prepare-platforms.sh`
- Windows PowerShell: `cd mobile; ./prepare-platforms.ps1`
- Run `flutter analyze` and `flutter test` (a widget smoke test is included), and fix any SDK-specific issues. Run an emulator/simulator, and use `flutter run`.
- For connected demo mode only, backend must be running. Android Studio emulator uses `http://10.0.2.2:3000`, iOS simulator uses `http://127.0.0.1:3000`. Run with no API_BASE for offline preview; override with `flutter run --dart-define=API_BASE=http://10.0.2.2:3000`.
- For local HTTP, Android debug-only manifest needs INTERNET permission and a debug-only cleartext allowance if required by your SDK. iOS simulator may require a development-only local-network/ATS exception. Do not broadly disable transport security for release builds. Use HTTPS for an actual deployed client.
- The native app stores the demo bearer token only in memory. The web console is the primary admin UI.

### Optional Docker

```sh
docker compose up --build
```

Docker is not installed in the build workspace; GitHub verification includes Compose runtime health, nonroot identity and persistence tests. Check CI status before asserting runtime verification. The compose mapping is loopback-only. Never publish seeded demo accounts or local HTTP to the internet.

## Tests

```sh
npm run check
npm test
```

Seven local automated integration tests cover authentication/session revocation, full matter lifecycle, access-control isolation, validation and cross-origin rejection, synthetic-document restrictions, verification/support resolution, web asset serving, and persistent data after restart.

## Architecture

- `backend/src/demo.mjs` and `backend/src/module/demo/`: Node.js HTTP JSON API, SQLite schema, scrypt password hashing, expiring hashed session tokens, role/office checks, audited transitions.
- `frontend/src/`: responsive website, customer portal, advocate portal, admin console and PWA.
- `mobile/`: Flutter client source and native scaffold generation scripts.
- `backend/tests/demo/` and `frontend/tests/`: integration and frontend workflow tests.
- `docs/API.md`: endpoint contract.
- `docs/DELIVERY.md`: verification and limitations.

The original plan recommended Fastify/PostgreSQL. For this runnable demo the implementation deliberately uses Node's built-in HTTP and SQLite to eliminate external dependencies. A separate Fastify/PostgreSQL staging foundation is included; the demo remains runnable without dependencies.

## Reset development data

Stop the server and delete the `data/` folder (only the local demo database). It will recreate on next start. This destroys all current demo requests and sessions.

## Production gates (not implemented)

No live advocate marketplace, automatic dispatch, public advocate profiles, referral/commission arrangements, payment collection, legal guarantee, actual Bar Council verification, identity/KYC, real file upload, real-time push notifications, OTP, external AI or court integrations. Obtain qualified legal advice and approve the actual revenue and engagement models before enabling any such features. Complete legal/privacy notices, agreements, data deletion and retention, policy enforcement, secure production authentication, TLS, encrypted storage, backups, least privilege, security review, and mobile QA before real-user use.

## Repository structure: local MVP and hosted demo

The repository preserves both implementations, including all authored application source, database schemas, tests, and platform scaffolding scripts.

| Folder | Purpose |
|---|---|
| `backend/` | Modular local demo and separate Fastify/PostgreSQL staging API, schema, tests, load script |
| `frontend/` | Shared responsive PWA components, feature pages, platform adapters, built static assets |
| `mobile/` | Flutter Android/iOS application source |
| `backend/tests/`, `frontend/tests/` | Integration, workflow, domain, repository mock tests |
| `demo/hosted/` | Hosted Worker backend, D1 migration, installable PWA, and hosted-demo integration tests |
| `docs/` | API contracts, delivery notes and test results |

Run all source checks and automated suites (including the production domain and repository mocks):

```sh
npm run check:all
npm run test:all
```

See [demo/hosted/README.md](demo/hosted/README.md) for the hosted version. The hosted project-specific identity is deliberately not included; the source uses the same D1 binding configuration and has a reproducible build. No production secrets, live records or legal approval documents are included.

## Production development track

- `backend/src/module/tenant/requests/`: separate Fastify/PostgreSQL/OIDC service foundation with domain tests, transaction-safe request lifecycle, version preconditions, idempotency, outbox and office-level data boundaries.
- `docs/PRODUCTION-ARCHITECTURE.md`: assumptions, 100,000-concurrent-user target, reliability/security gates and test plan.
- `.github/workflows/checks.yml`: automated source and integration/domain checks.
- Demo web interfaces now use a two-stage details/review/consent request flow, high-contrast focus indicators and responsive design improvements.

Read [backend/README.md](backend/README.md) before staging. The production service is synthetic-only, has not been deployed or load-certified and does not yet replace the demo API.

## Repository conventions

This repository follows the module-first layout of ProjectHub. Read [docs/DEVELOPMENT-STANDARD.md](docs/DEVELOPMENT-STANDARD.md) before changing code. Builds emit ignored artifacts; edit authored source rather than dist. The original demo API contract is preserved.

## Launch verification

See [docs/LAUNCH-GATES.md](docs/LAUNCH-GATES.md), [legal release gates](docs/legal/RELEASE-GATES.md) and [GitHub Actions](https://github.com/piyush72yaduvanshi/vakeelNow/actions). Native CI produces a debug Android offline APK and an unsigned iOS simulator build only, not store releases. The real PostgreSQL integration runs only on an explicitly disposable loopback test database.
