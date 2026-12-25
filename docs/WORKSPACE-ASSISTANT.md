# Workspace engineering increment
## Task board
The local browser demo and authenticated synthetic PostgreSQL staging API include a counsel-specific workboard. Verified advocates can create tasks for assigned matters, select priority and optional due date, and move To do → In progress → Review → Done (with defined reopens/returns). Client and operations roles cannot access internal task data. Task creation uses a client UUID for replay detection; changes use optimistic versions, row locks and transactional audit events. PostgreSQL RLS scopes both office and actor. Existing request membership lookup runs on each call. Task listings are bounded (100 max); cursor pagination, comments, collaborative reassignment and notifications are later product work. The hosted Worker and Flutter app have not been cut over to these new endpoints.

## Grounded workspace assistant (extractive retrieval baseline)
Trusted source corpus is five versioned, original synthetic workflow snippets in the assistant service. The authenticated membership and verification state determines the source allowlist *before* lexical overlap retrieval. Results are bounded to two passages. The response is assembled exclusively from approved content; source IDs and versions are returned. Unknown subjects, sensitive requests and obvious injection patterns abstain. No uploads, private matter data, external model calls, server-side conversation history, actions or tools. The local web UI keeps at most five exchanges in memory for the current assistant page and clears them on navigation back or logout; no history is sent to the server. No raw questions are written to application logs. Local demo throttles per authenticated user; production distributed rate limiting is not yet configured.

This is a functioning extractive retrieval-plus-answer baseline, **not** a vector/LLM RAG integration. It deliberately cannot give legal advice. The deterministic answer is not a general chatbot or a guarantee against all adversarial inputs. Future production RAG requires a reviewed private ingestion pipeline, work-level ACL before retrieval (including deletion propagation), embeddings/index isolation, adversarial evaluation, model vendor/data processing contractual review, egress allowlist, redaction and bounded output with citations. Keep external inference disabled until approvals and cost controls exist. See OWASP LLM08 (https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/).

## API roles
| Endpoint | Client | Verified advocate | Operator |
|---|---|---|---|
| GET /v1/tasks | Denied | Own assigned matters | Denied |
| POST /v1/tasks | Denied | Own assigned matters | Denied |
| POST /v1/tasks/:id/transitions | Denied | Own task, version check | Denied |
| POST /v1/assistant/query | Client workflow | Counsel workflow | Operations workflow |

Local demo uses /api equivalents and admin → operator mapping for guidance. All staging endpoints require signed bearer JWT and office ID. No real personal data or production release.
