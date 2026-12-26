# JSON API contract

Base URL: http://localhost:3000/api
All responses are JSON. Mutation bodies are JSON. Errors: `{ "error": "message" }`.
For local web use the HttpOnly SameSite=Strict session cookie; native clients use Authorization: Bearer TOKEN. Authentication tokens expire after eight hours. All credentials and records are synthetic.

| Method | Route | Role | Purpose |
|---|---|---|---|
| GET | /health | Public | Demo service status |
| POST | /auth/login | Public | Email/password sign-in; returns user and token |
| POST | /auth/logout | Authenticated | Revoke current session |
| GET | /me | Authenticated | Account and office |
| GET | /requests | Client/verified advocate | Scoped request list |
| POST | /requests | Client | New request |
| GET | /requests/:id | Authorised client/advocate | Details, history, messages, document metadata |
| POST | /requests/:id/transition | Authorised client/advocate | State transition |
| POST | /requests/:id/messages | Authorised client/advocate | Send a demo message |
| POST | /requests/:id/documents | Owning client | Store synthetic text document |
| GET | /requests/:id/documents/:docId | Authorised client/advocate | Read synthetic document |
| GET | /tickets | Authenticated | Scoped tickets / operations queue |
| POST | /tickets | Client/advocate | Create concern |
| GET | /admin/overview | Admin | Metadata, verification queue, audit and totals |
| POST | /admin/advocates/:id/verify | Admin | Record synthetic review |
| POST | /admin/tickets/:id/resolve | Admin | Resolve concern |

Example new request:

```json
{"service":"Court-day assistance","court":"Jhansi District Court","hearing_date":"2026-12-23","summary":"Fictional hearing context.","consent":true}
```

Supported services: Court-day assistance, Consultation, Document review. All requests constrained to the connected office on the authenticated account.

Allowed transitions:
- submitted → proposed (verified counsel, reviewed:true, scope string)
- submitted → declined (verified counsel)
- proposed → confirmed (client, accepted:true)
- confirmed → completed (assigned counsel)
- submitted/proposed → cancelled (client)

Messages: `{"body":"Fictional clarification"}`.
Synthetic documents: `{"name":"synthetic-note.txt","content":"Fictional text","synthetic":true}`.
Support: `{"category":"Other","body":"Fictional concern","request_id":"optional request reference"}`.
Review: `{"reviewed":true}`. Resolve: `{"response":"Fictional resolution"}`.

Notes: admin request overview returns metadata only, not the matter content. The advocate query is scoped by office and, once proposed, by assigned advocate. Verification for this demo is only a simulated boolean.

## DB entities
offices, users, sessions, requests, events, messages, documents, tickets, audit.
See backend/src/config/demo-db.mjs for actual schema and foreign keys.

## Counsel task board and workspace assistant (synthetic-only)
Staging uses /v1; local SQLite uses /api with the same route names. See WORKSPACE-ASSISTANT.md for role boundaries.
- GET /tasks: verified assigned counsel; returns bounded tasks. Local demo also returns the assigned matter selector.
- POST /tasks: `{"id":"client-generated-uuid","matterId":"assigned-matter-id","title":"Fictional checklist","priority":"normal","dueDate":null,"syntheticOnly":true}`. In staging, matter ID is a UUID; local uses VN references. Same UUID + same payload replays; conflicting payload returns 409.
- POST /tasks/:id/transitions: `{"status":"in_progress","version":1}`. Valid states: todo, in_progress, review, done. Stale or invalid transition returns 409. Audit is transactional.
- POST /assistant/query: `{"question":"How do I move a task?","syntheticOnly":true}`. Role-scoped approved source answer, source IDs/versions, abstained flag. No LLM or external documents.

### Staging-only approved document retrieval
- GET /v1/documents/:id: explicit per-document actor grant, verified counsel or client; 404 for ungranted/missing/unapproved documents, 403 for operators.
- POST /v1/assistant/query with scope=documents: two or fewer authorized approved excerpts with source IDs and versions, abstention if no match. Default scope retains built-in role-specific workflow guidance. No external LLM.
- 429 with Retry-After on assistant/document shared budget exhaustion; 503 on resource saturation.
See SECURITY-FIRST-RAG.md for role grants, optional pgvector migration and limitations.

### Optional external synthetic semantic retrieval
POST /v1/assistant/query with scope=semantic, syntheticOnly=true, externalInferenceConsent=true. Server opt-in is required. The semantic provider embeds the query and chooses approved excerpts; final text is exact authorized passages with citations, no free-form legal advice. 503 when disabled/provider unavailable, 429 when daily budget is exhausted. Do not submit real legal or personal data. See OPERATIONS-AND-SEMANTIC-RELEASE.md.
