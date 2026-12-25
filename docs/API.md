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
