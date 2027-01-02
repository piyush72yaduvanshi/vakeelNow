# Production Foundation — Phase 1 (synthetic staging)

This is the new Fastify/PostgreSQL implementation, separate from the tested SQLite demo and hosted PWA. It is **not** a production release. It refuses to boot unless synthetic-only mode is explicitly enabled.

## Scope implemented
- OIDC access token verification (configured issuer, audience, public JWKS and constrained algorithms), office membership lookup on every transaction.
- PostgreSQL normalized schema, indexed keyset pagination, tenant row-level security, parameterized SQL.
- Transactional idempotency for request creation, row locks + version preconditions for transitions, event + outbox writes within the same transaction.
- Request lifecycle for connected clients and independently reviewing verified counsel; office operators see only metadata.
- Bounded inputs, generic failures, no body/authorization logging, health endpoints, per-replica connection-pool cap and transaction timeouts.
- Domain tests and a staging-only k6 read-workload script.

## Repository paths
- `src/server.mjs`: staging Fastify bootstrap.
- `src/module/tenant/requests/`: route, domain and repository layers.
- `src/config/`, `src/middleware/`, `src/validators/`: shared staging infrastructure.
- `src/demo.mjs` and `src/module/demo/`: independent offline demo.
- `tests/demo/`, `tests/production/`: separate test suites.

## Local staging setup (requires external dependencies)
Run the commands in this directory (backend/).

1. Use a dedicated staging PostgreSQL instance and separate migration/application roles; apply migrations/0001_core.sql through migrations/0014_scan_and_account_erasure.sql in order (0005–0006 and 0012–0014 need role-creation privileges) with the migration role. Grant the non-owner application role only required table operations; do not grant superuser or BYPASSRLS. Configure TLS and ensure privileges are reviewed before staging.
2. Provision fictional office, OIDC identity and membership records through a controlled admin process. No public registration or actual legal records are included.
3. Install dependencies (Node 24+): npm ci. Lockfile is committed. Real PostgreSQL 16.16 and signed-local-JWT integration passed; an external OIDC provider remains unverified. See tests/integration/postgres.test.mjs for disposable role grants.
4. Copy .env.example into a private local .env, fill valid staging values, and run node --env-file=.env src/server.mjs.
5. npm run check and npm test validate source syntax and pure domain rules and mocked repository transactions only.

## Endpoint contract
Authorization: Bearer OIDC token; X-Office-Id: UUID; Idempotency-Key required for create.
- GET /health/live, /health/ready
- POST /v1/requests
- GET /v1/requests?limit=25&cursor=...
- GET /v1/requests/:id
- POST /v1/requests/:id/transitions (status, version, applicable review/accept/scope fields)

Create expects service (court_day, consultation, document_review), court, hearingDate (YYYY-MM-DD), summary, consent:true and syntheticOnly:true.
No payment, public advocate matching, binding legal engagement, real documents, real messaging, or notifications are enabled in this foundation. Client/web cutover to /v1 is pending; existing demo uses its own /api paths. The internal outbox consumer is implemented but not deployed. It does not send notifications or publish to an external broker.

Build the synthetic staging API image separately using `docker build -t vakeelnow-staging backend` from the repository root. Supply the staging-only environment securely at runtime; never bake credentials into the image. Readiness checks the required schema and restricted DB role, not only TCP connectivity. CI verifies container boot against disposable PostgreSQL.


## Identity profile and internal event delivery
Staging accepts RFC 9068-style JWT access tokens (typ at+jwt, issuer, API audience, subject, expiry, issued-at, token ID and approved client ID; RS256 or ES256; maximum token age 15 minutes). Set OIDC_ALLOWED_CLIENT_IDS to comma-separated registered staging app IDs. The issuer/JWKS must be fixed HTTPS URLs. No ID tokens or role claims are trusted. The mock remote JWKS tests and real DB membership tests do not establish external IdP interoperability; actual provider configuration and sign-in/client cutover are still required. See https://www.rfc-editor.org/rfc/rfc9068.html.

Migration 0005 introduces the NOLOGIN vn_outbox_consumer group and a metadata-only internal receipt ledger. Provision a separate restricted worker login inheriting only that group, using a secret manager; do not grant it to the API role. Use SYNTHETIC_ONLY=true and OUTBOX_DATABASE_URL to run `node src/worker.mjs` in a separate worker process/container (override the API health check with an appropriate worker probe/supervisor; use the same image). No external endpoint or user notifications are enabled. Batches of up to 50 use SKIP LOCKED and commit receipts and published markers in one transaction, with bounded retries and graceful shutdown. Failed transactions leave events pending. Published means stored in the internal ledger, **not** externally delivered. Retention, external sink/idempotency and worker alerts need separate approval and deployment.

Optional provider smoke: `node scripts/verify-semantic-provider.mjs` requires SYNTHETIC_ONLY=true, APPROVE_EXTERNAL_SYNTHETIC_PROCESSING=true, APPROVE_PROVIDER_SMOKE_COST=true and a secret OPENAI_API_KEY; it makes two billed requests using fixed fictional text, reports pass/fail only, and is not run automatically.

See [private staging operations](../docs/STAGING-OPERATIONS.md) for source-level deployment, monitoring, encrypted backup, opt-in RabbitMQ publisher, secret files and load plan validation.


## Synthetic workspace identity and matter messages
- GET /v1/me — rechecks enabled identity and office membership, returns role, verification status and coarse UI capabilities. Capabilities are hints only; every API retains object-level authorization.
- GET /v1/requests/:id/messages?limit=25&cursor=... — assigned client/counsel only, newest first, bounded keyset pagination.
- POST /v1/requests/:id/messages — body: {id (UUID), body (1–1000 characters), syntheticOnly:true}. Client-supplied UUID supports exact retry after uncertain network outcomes. New writes are allowed only for proposed/confirmed matters; closed matters allow historical reads and exact retry. No attachments, push, or external delivery.
- Migration 0007 requires the API role to receive SELECT, INSERT only on matter_messages; no UPDATE, DELETE or TRUNCATE. Readiness fails closed if missing or overprivileged. Forced RLS denies other-office/nonparticipant reads and writes. Existing per-actor shared database budget applies to reads/new writes/replays (60/minute; unsuccessful transactions roll back).
- No demo client cutover is included; /api remains independent. Never use these endpoints with real data.

## Synthetic support and operator audit (migration 0008)

- GET /v1/support/tickets?status=all&limit=25&cursor=...: requester sees own tickets, operator sees office queue. Pending counsel can raise account/support concerns. Open/resolved filtering and bounded keyset pagination.
- POST /v1/support/tickets: {id (UUID), category (account/privacy/technical/accessibility/feedback), body (5–600 characters), syntheticOnly:true}. Exact retries are idempotent; conflicting payloads return 409.
- POST /v1/support/tickets/:id/resolve: operator only, {response (3–600 characters), syntheticOnly:true}. One immutable resolution, exact same-operator retry allowed. No matter links, attachments, user identity proofs, notifications or actual case content.
- GET /v1/admin/requests/:id/audit?limit=25: operator-only request event kind, version and timestamp. No private summary, scope or actor ID. Read bounded by office and request.
- Apply migration 0008 before deploying; grant API login SELECT, INSERT on support_tickets and support_resolutions, and column-level SELECT(office_id,request_id,kind,request_version,created_at) on request_events. Retain existing INSERT grant on request_events. Do not give full-table SELECT on request_events or UPDATE/DELETE/TRUNCATE on any of these audit/support tables. Readiness verifies schema/RLS and key grants.
- Support and operator audit share a 60/min actor budget. No new external delivery. These are private synthetic endpoints, not connected to the demo /api UI or actual login provider.

## Staging clients and in-app activity (migration 0009)

- GET /v1/documents?limit=25&after=UUID: metadata-only list of currently approved, granted fictional documents; the existing detail endpoint independently rechecks authorization.
- GET /v1/activity?limit=25: recent durable matter-state events and support-resolution metadata. Participants see own/assigned matters and own support; operators see office-scoped metadata. No actor IDs, message body or private summaries in the feed. Shared rate budget, newest-first bounded read. Not a read/unread ledger, push, SMS or email notification service.
- Apply migration 0009 before enabling readiness; the participant policy shares the operator audit column grant. No extra table privileges. No real document upload, identity lifecycle, or retention/deletion workflow added.
- Private Compose ingress serves /staging/ from the read-only frontend/staging directory. Connect only with a short-lived approved fictional staging access token and office UUID; browser memory only, no third-party calls/redirects/cookies/local storage. HTTPS required for remote operators; same-origin API. This is a separate staging console, not a cutover of the public/demo PWA.
- Flutter: compile with `--dart-define=STAGING_API_BASE=https://<approved-private-staging-origin>` to enable the staging screen; default remains offline demo. Staging client reads activity, matters, tasks, documents and support and calls workspace assistant. Web console additionally creates fictional matters, messages and support tickets and resolves support as operator. Full workflow mutation parity, managed OAuth login, token renewal, physical device QA and signed release remain pending.

## Fictional self-service account suspension (migration 0010)
POST /v1/account/suspend requires {confirm:true,syntheticOnly:true} and an authenticated staging access token. The office is resolved from the existing header; the acting identity is derived from the verified token, never body fields. The narrow SECURITY DEFINER function locks only the caller's office membership, refuses operator suspension and unresolved matters/unfinished counsel tasks, flips active=false and records one immutable audit event. Exact retries return suspended/replayed without duplicate audit. Subsequent regular API transactions fail membership checks. Grant API role EXECUTE on public.suspend_own_membership(text,text,uuid), never UPDATE on memberships or direct membership_access_events access. Trusted schema owner/migration operator can inspect audit; restoration remains an authorized manual operation. Not IdP revocation, account deletion or legal retention approval.

## Fictional matter documents and activity receipts (migration 0011)

- GET /v1/requests/:id/documents?limit=25&cursor=... returns metadata for assigned participants, including withdrawal state. GET /v1/requests/:id/documents/:documentId reads active fictional text only.
- POST /v1/requests/:id/documents accepts {id:UUID,title,content,syntheticOnly:true}. Text is bounded to 8192 UTF-8 bytes; no binary, attachments, external storage or file execution. Assigned participants with proposed/confirmed matters only. Retried identical writes return the same metadata; conflicting UUID reuse fails.
- POST /v1/requests/:id/documents/:documentId/withdraw with {confirm:true,syntheticOnly:true} is author-only, clears active content and retains metadata/withdrawal timestamp. It is not secure physical erasure, backup erasure, real account deletion or legal retention compliance. Curated assistant corpus is independent; matter document text is not indexed or sent to AI.
- GET /v1/activity includes per-actor read_at. POST /v1/activity/read accepts {kind: matter/support, referenceId:UUID, version:integer}. Only currently visible events may be marked; exact repeats are idempotent, other recipients are unaffected. No external delivery, global unread count, or retention cleanup.
- Grant the API login SELECT,INSERT on matter_documents and activity_read_receipts, UPDATE(content,withdrawn_at) only on matter_documents. Do not grant table-level UPDATE, DELETE, TRUNCATE or UPDATE of other columns. Forced RLS and readiness checks enforce boundaries. New documents and activity use bounded shared actor budgets.

## Quarantined fictional sample uploads and expiry (migration 0012)

Private staging only: POST /v1/requests/:id/uploads accepts a UUID, filename, mediaType (application/pdf or image/png), canonical base64 and syntheticOnly:true. Maximum 64 KiB decoded, signature/extension match, 20 retained sample records per assigned matter, shared actor rate budget and exact retry. GET lists metadata. Author POST /v1/requests/:id/uploads/:uploadId/withdraw with confirm:true,syntheticOnly:true clears active bytes; no download, preview, scanning verdict, release or AI ingestion. Magic-byte checks are not malware scanning. No real legal files are allowed.

API grants: SELECT(office_id,matter_id,id,author_id,filename,media_type,byte_size,sha256,state,created_at,expires_at,purged_at), INSERT on matter_uploads; UPDATE(payload,state,purged_at) only. Never grant payload SELECT, table UPDATE/DELETE/TRUNCATE, or expiry function EXECUTE to API role.

Each sample expires after 24 hours. An authorized separate login inheriting only vn_upload_retention can run `SYNTHETIC_ONLY=true APPROVE_SYNTHETIC_RETENTION=true node backend/scripts/expire-synthetic-uploads.mjs` from repo root; provide RETENTION_DATABASE_URL_FILE securely, not in git/chat. Schedule on private infrastructure; one bounded batch of 100 per invocation. The operation clears live bytes and preserves audit metadata; older backups/MVCC history may retain bytes. This is not permanent erasure or an independently validated legal retention schedule.

## Synthetic artifact row purge and notification testing (migration 0013)

The restricted retention maintenance command now also deletes already-content-free fictional upload/document metadata after a seven-day grace period, up to 100 of each per invocation. It never deletes active files, matters, accounts or backups. The deletion is logical PostgreSQL row deletion, not physical media erasure; previous backups, WAL/MVCC, replicas and retention obligations require an independent approved policy. No real data is permitted. Reuse of purged document IDs becomes possible after this retention window.

The internal receipt transaction now enqueues three synthetic channel jobs per newly delivered matter event, one for each of email/SMS/push. Only event ID/type/version and channel are included; no contacts, office or request identifiers, case text or payload bytes. Existing historical receipts are not backfilled. Each job has retry, delivered and dead states, up to five attempts. The stable event-ID/channel key supports at-least-once idempotent delivery. The separate vn_notification_dispatcher role can read only these jobs and update delivery state, with no underlying data access. Neither API nor previous worker/broker logins should inherit it.

Run a disposable test receiver on a private loopback host (not a provider):
```sh
SYNTHETIC_ONLY=true APPROVE_SYNTHETIC_NOTIFICATION_DELIVERY=true node backend/scripts/synthetic-notification-sink.mjs
```
Configure an isolated notification login inheriting only vn_notification_dispatcher and provide NOTIFICATION_DATABASE_URL_FILE via the authorized staging secret manager. With the same two explicitly true synthetic flags and SYNTHETIC_NOTIFICATION_SINK_URL=http://127.0.0.1:18091/deliver, run `node backend/scripts/dispatch-synthetic-notifications.mjs`. Each invocation attempts up to 30 jobs; the test sink does in-memory deduplication and exact acknowledgment. No real SMTP, SMS carrier or device push provider is connected. No recipients, addresses, device tokens or third-party calls are accepted. Do not run this against an actual service; the real provider adapter, durable destination consent, preference/revocation, message redaction, provider account and delivery verification remain launch gates.

## Fictional scan, review and account erasure (migration 0014)

Grant the API login column-level SELECT on matter_uploads(scan_state,approved_at) in addition to its existing columns. Never grant UPDATE on scan/review fields or EXECUTE on the scan, reviewer or erasure functions. The API returns pending/clean/blocked/failed metadata, never scan signatures. The separate roles vn_upload_scanner, vn_upload_reviewer and vn_account_eraser have only narrowly scoped function EXECUTE.

- Scanner: with a separately provisioned local clamd process, fresh signature database, scan limits and network isolation, the dedicated scanner login uses SCANNER_DATABASE_URL_FILE and the one-shot command `SYNTHETIC_ONLY=true APPROVE_SYNTHETIC_SCAN=true node backend/scripts/scan-synthetic-uploads.mjs`. CLAMD_PORT defaults to 3310 on literal 127.0.0.1. Up to ten samples per invocation; errors retry after one minute, then fail after three attempts. Clamd protocol tests use a local fake daemon: actual engine/signatures not verified.
- Reviewer: only after independent actual scanner verification, use REVIEW_DATABASE_URL_FILE, REVIEW_OFFICE_ID, REVIEW_MATTER_ID, REVIEW_UPLOAD_ID and explicit SYNTHETIC_ONLY/APPROVE_SYNTHETIC_FILE_RELEASE=true with backend/scripts/approve-synthetic-upload.mjs. Clean is not equivalent to safe; an operator must independently review a fictional sample. Approval is recorded by timestamp. Do not grant the review role to API or scanner.
- Optional download: disabled unless the operator explicitly grants EXECUTE on public.read_approved_synthetic_upload(uuid,uuid,uuid) to the API role after engine and release policy verification. GET /v1/requests/:id/uploads/:uploadId/download then serves only reviewed, unexpired fictional bytes as an attachment, with no-store and nosniff. Validated office/active participant role enforced again in the definer. Withdrawal and expiry immediately disable further reads. No grant/deployment by default.
- Erasure: after separately authorized account review, use ERASURE_DATABASE_URL_FILE and ERASURE_ACCOUNT_ID with SYNTHETIC_ONLY=true APPROVE_SYNTHETIC_ACCOUNT_ERASURE=true and backend/scripts/erase-synthetic-account.mjs. Every membership must be inactive and non-operator; shared retained records cause atomic refusal, not cascade deletion. Only the local fictional identity and eligible memberships/access events/ACL/rate state are removed. No IdP revocation, WAL/physical erasure or deletion of shared records.
- Local backup expiry: run ops/backup/expire-local-bundles.mjs with a dedicated private canonical BACKUP_DIRECTORY, approved BACKUP_RETENTION_DAYS (7–365), SYNTHETIC_ONLY=true and APPROVE_SYNTHETIC_BACKUP_RETENTION=true. Default dry run; APPLY_BACKUP_EXPIRY=true explicitly unlinks eligible old encrypted local bundles. Operator must verify retention/holds, successful current restore and exclusive filesystem access first. Does not touch offsite copies, snapshots, object versioning, WAL or securely erase blocks.

### Independent provider sandbox checks

The existing loopback notification dispatch remains unchanged. A new one-shot verification command, backend/scripts/verify-notification-provider.mjs (email, sms or push), is deliberately separate from the delivery queue. SYNTHETIC_ONLY=true and APPROVE_SANDBOX_NOTIFICATION_PROBE=true are required. Use secret files, never chat/commits. Email uses RESEND_TEST_KEY_FILE and the provider's fixed simulated recipient; SMS uses TWILIO_TEST_ACCOUNT_SID_FILE and TWILIO_TEST_AUTH_TOKEN_FILE with TWILIO_TEST_CREDENTIALS_CONFIRMED=true (test credentials only); push uses FCM_SANDBOX_PROJECT and short-lived FCM_SANDBOX_ACCESS_TOKEN_FILE with validate_only=true. No real recipient or matter data. Local mocked HTTP tests only; no real credentials, vendor requests, device token lifecycle, consent policy or live delivery verified. A successful API response is not a delivered notification.
