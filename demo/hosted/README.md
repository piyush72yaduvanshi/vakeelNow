# VakeelNow — Hosted PWA demo (v0.2.0)

This directory contains the hosted version of VakeelNow. It is distinct from the local Node/SQLite implementation under backend/src/module/demo.

## Main components

- ../../frontend/: shared PWA source, hosted adapter and public assets
- worker/logic.js: Worker router; worker/module/, worker/config/, worker/repository/ and worker/utils/: Worker API, fictional role simulation, owner-scoped data and request state transitions
- drizzle/0000_demo_state.sql: D1 schema migration
- scripts/build.mjs: builds shared frontend source and embeds the hosted output into a deployable Worker module
- tests/live.test.mjs: exercises the Worker API with an in-memory SQLite D1 test adapter

## Build and test

Use Node.js 24+.

```sh
npm run check
npm run build
npm test
```

The build output is dist/server/index.js. Deploy to a Cloudflare Worker environment with an appropriately configured D1 DB binding and apply the supplied migration. The hosted implementation expects authenticated user identity to be injected by its trusted hosting/access layer. A direct public deployment without that trusted access layer is not supported. The simulated customer/advocate/admin selector is not an independent production authentication system.

The .openai/hosting.json file contains the required binding name. Set the project identifier only in an authorized Site checkout for actual Sites deployment. The existing hosted demo is unaffected by copying this project.

All seeded records are fictional. Do not submit real legal information or use this prototype for actual legal services. No payment or public matching is enabled. Native mobile build, real-device testing, Docker validation and production legal/security clearance remain pending.
