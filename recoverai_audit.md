# RecoverAI — Deep Technical Audit Report
*Audit Date: September 2, 2026*

---

## A. Executive Summary

RecoverAI is a well-conceived **AI-powered Revenue Recovery platform** with a solid and surprisingly mature backend. The server-side implementation is genuinely strong: it has real tool-calling LLM integration, a deterministic recovery scoring engine, proper database models, working authentication, audit logging, and a meaningful seed dataset. The AI agent architecture is real — not just a chatbot — and the fallback mode is thoughtfully implemented.

The **critical blocking issue** is the frontend: the entire `client/src` directory is still the default **Vite TypeScript starter template** (counter, logos, Vite docs links). The `index.html` references `main.tsx` but only `main.ts` exists — the React app has **never been built**. All React dependencies (React Router, TanStack Query, Recharts, React Hook Form, Lucide) are installed but completely unused.

The backend is approximately **70–75% complete** as a standalone API. The frontend is **0% complete** as a product. This is a significant but recoverable gap — the back-end architecture is strong enough that once the frontend is built, this can be a genuinely impressive demo.

---

## B. Current Architecture

```
recover-ai/
├── server/                          ← Node.js + Express + TypeScript
│   └── src/
│       ├── app.ts                   ← Express app factory
│       ├── index.ts                 ← Server entry point
│       ├── config/
│       │   ├── env.ts               ← Zod-validated env config
│       │   └── database.ts          ← MongoDB connection
│       ├── models/                  ← Mongoose schemas
│       │   ├── User.ts
│       │   ├── Customer.ts
│       │   ├── Payment.ts
│       │   ├── RecoveryCase.ts
│       │   ├── AgentRun.ts
│       │   └── ActionLog.ts
│       ├── routes/                  ← Express route definitions
│       ├── controllers/             ← Request handlers
│       ├── services/
│       │   ├── ai/
│       │   │   ├── agentService.ts  ← REAL agentic loop
│       │   │   ├── aiProvider.ts    ← OpenAI-compatible LLM client
│       │   │   └── tools/
│       │   │       └── agentTools.ts ← 8 tool definitions + executor
│       │   ├── analytics/
│       │   │   └── analyticsService.ts
│       │   ├── auth/
│       │   │   └── authService.ts
│       │   └── recovery/
│       │       ├── recoveryEngine.ts ← Deterministic scoring
│       │       ├── recoveryService.ts ← Payment analysis
│       │       └── actionExecutor.ts ← Action execution + audit
│       ├── middleware/
│       ├── prompts/
│       │   └── systemPrompt.ts      ← Agent + message prompts
│       ├── types/
│       ├── utils/
│       └── validators/
│
├── client/                          ← Vite + React (INSTALLED, NOT BUILT)
│   └── src/
│       ├── main.ts                  ← DEFAULT VITE STARTER (NOT React)
│       ├── counter.ts               ← Default Vite example
│       ├── index.css                ← Tailwind setup (ready)
│       └── style.css                ← Default Vite styles
│
├── docker-compose.yml               ← MongoDB + server + client
└── .env.example                     ← Environment template
```

**Data Flow (working on backend):**
```
HTTP Request
  → Express Router
  → Auth Middleware (JWT)
  → Validation Middleware (Zod)
  → Controller
  → Service Layer (recovery/analytics/ai)
    → AI Agent (LLM + Tool Loop)
    → Recovery Engine (deterministic scoring)
    → Action Executor (safe execution + audit)
  → MongoDB (Mongoose)
  → JSON Response
```

---

## C. File/Module Breakdown

| File | Purpose | Status |
|---|---|---|
| `server/src/app.ts` | Express app setup | ✅ Complete |
| `server/src/config/env.ts` | Zod env validation | ✅ Complete |
| `server/src/models/User.ts` | User schema | ✅ Complete |
| `server/src/models/Customer.ts` | Customer schema | ✅ Complete |
| `server/src/models/Payment.ts` | Payment schema | ✅ Complete |
| `server/src/models/RecoveryCase.ts` | Recovery case schema | ✅ Complete |
| `server/src/models/AgentRun.ts` | Agent run log schema | ✅ Complete |
| `server/src/models/ActionLog.ts` | Audit log schema | ✅ Complete |
| `server/src/services/ai/agentService.ts` | Agent loop + fallback | ✅ Complete |
| `server/src/services/ai/aiProvider.ts` | LLM HTTP client | ✅ Complete |
| `server/src/services/ai/tools/agentTools.ts` | Tool definitions + executor | ✅ Complete |
| `server/src/services/recovery/recoveryEngine.ts` | Scoring algorithm | ✅ Complete |
| `server/src/services/recovery/recoveryService.ts` | Payment analysis | ✅ Complete |
| `server/src/services/recovery/actionExecutor.ts` | Action execution | ✅ Complete |
| `server/src/services/analytics/analyticsService.ts` | Dashboard analytics | ✅ Complete |
| `server/src/services/auth/authService.ts` | Argon2 + JWT | ✅ Complete |
| `server/src/prompts/systemPrompt.ts` | Agent + message prompts | ✅ Complete |
| `server/src/scripts/seed.ts` | Database seeder | ✅ Complete |
| `server/tests/recovery.test.ts` | Engine unit tests | ✅ Basic |
| `server/tests/api.test.ts` | API integration tests | ✅ Basic |
| `client/src/main.ts` | **DEFAULT VITE STARTER** | ❌ Not built |
| `client/src/counter.ts` | Default Vite example | ❌ Irrelevant |
| `client/src/index.css` | Tailwind setup | ✅ Ready |
| `client/index.html` | Root HTML (references main.tsx) | ⚠️ Broken ref |

---

## D. COMPLETED

### Backend (solid foundations)
- **JWT Authentication** — Argon2 password hashing, JWT sign/verify, role-based access (`admin`/`analyst`), request ID propagation
- **MongoDB Models** — All 6 core models with appropriate indexes, enums, and timestamps
- **Recovery Scoring Engine** — Deterministic, multi-factor scoring algorithm (10+ factors: failure reason weights, payment method weights, customer success rate, attempt number, recency, LTV, risk level, historical recovery rate). Score 0–100, classified as Low/Medium/High/Very High
- **Recovery Action Recommendation** — Rule-based decision tree mapping score + context to 6 action types (`retry_payment`, `send_reminder`, `generate_payment_link`, `offer_discount`, `escalate_to_human`, `no_action`)
- **AI Agent Loop** — Real multi-turn tool-calling loop (max 8 iterations), handles tool results, pushes results back into conversation context, saves AgentRun records
- **AI Provider** — OpenAI-compatible HTTP client with `tool_choice: auto`, 60s timeout, error propagation
- **8 Agent Tools** — `get_failed_payments`, `get_customer_profile`, `analyze_payment`, `calculate_recovery_probability`, `recommend_recovery_action`, `generate_recovery_message`, `execute_recovery_action`, `get_revenue_analytics` — all wired to real database queries
- **Fallback/Demo Mode** — Smart keyword-based fallback that still calls real tools when AI API key is absent
- **Action Executor** — Confirmation flow for sensitive actions, simulated recovery success (probability-weighted), ActionLog audit trail
- **Analytics Service** — Dashboard summary, trend data, payment method breakdown, customer segment breakdown, failure reason aggregations
- **Seed Script** — 120 customers, 500+ payments with weighted realistic failure distributions (Indian names, INR amounts), recovery cases auto-generated via real scoring engine
- **Input Validation** — Zod schemas for all endpoints (body, query, params)
- **Error Handling** — Typed AppError hierarchy, centralized error middleware
- **Rate Limiting** — `express-rate-limit` applied globally
- **Security Headers** — `helmet` applied
- **CORS** — Configured for client URL
- **Audit Logging** — Every login, action, agent chat, and demo scenario logged to ActionLog
- **Structured Logging** — JSON logger with timestamps, levels, timed ops
- **Health Check Endpoint** — `/api/health` returns DB state + AI config status
- **Docker Setup** — Multi-stage Dockerfiles for both server and client, docker-compose with health checks
- **Nginx Config** — SPA routing + API proxy
- **Basic Tests** — Unit tests for scoring engine, auth functions, and API integration with MongoMemoryServer
- **System Prompt** — Detailed prompt with tool usage policy, hallucination prevention rules, output format guidance

---

## E. PARTIALLY IMPLEMENTED

| Item | What Exists | What's Missing |
|---|---|---|
| **Frontend** | Dependencies installed, Tailwind configured, index.html, design system tokens | Zero React components; `main.ts` is Vite starter boilerplate |
| **Agent Confirmation Flow** | `requiresConfirmation: true` returned from executor | Frontend UI to show confirmation dialog doesn't exist |
| **Agent Reasoning** | `reasoningSummary` field in AgentRun | Always set to static "Executed N tool calls" |
| **Demo Scenario** | `runDemoScenario()` fully implemented, route exists | No UI trigger or result display |
| **Analytics** | Full analytics service computing trends, segments | No frontend charts |
| **Audit Logs Endpoint** | Endpoint exists, queries ActionLog | Admin-only; analyst can't access; no frontend page |
| **agentRun endpoint** | GET `/api/agent/runs/:id` exists | No frontend UI to show tool-call history |
| **Profile Update** | PATCH `/api/auth/profile` exists | Security vulnerability + no frontend page |
| **Seed script** | 120 customers, 500+ payments | Only 1 ActionLog entry; no pre-seeded agent runs or history |

---

## F. MISSING

| Category | Missing Item |
|---|---|
| **Frontend** | Login, Dashboard, Payments list, Recovery cases, Customer list, AI Agent chat UI, Audit log, Navigation/layout |
| **Frontend** | API client layer, Auth context/store, Loading states, Error states, Empty states |
| **Frontend** | `main.tsx` (React entry point) — referenced in index.html but doesn't exist |
| **Orders** | No `Order` model — no concept of what product/service the payment was for |
| **Merchant** | No `Merchant` model — single-tenant only |
| **Recovery Scheduling** | No cron/job scheduler for actual retries |
| **Email/SMS Integration** | `send_reminder` and `generate_payment_link` are simulated — no real delivery |
| **Webhook Ingestion** | No endpoint to receive real-time payment failure events |
| **Agent Streaming** | No SSE/WebSocket for progressive LLM output |
| **Agent Memory** | Conversation history is client-side only — not persisted server-side |
| **Explainability UI** | No visual representation of scoring factors or tool call chain |
| **Password Reset** | No forgot-password flow |
| **Database Migrations** | No migration system |

---

## G. BROKEN

| Item | Description | File |
|---|---|---|
| **`index.html` → `main.tsx`** | `index.html` references `main.tsx` but only `main.ts` exists — build will fail | `client/index.html`, `client/src/main.ts` |
| **`updateProfile` field injection** | `{ $set: req.body }` allows injecting `role`, `passwordHash`, etc. | `server/src/controllers/authController.ts:27` |
| **Priority filter pagination** | When filtering by priority, code re-filters in-memory; `total` returned is for pre-filtered set | `server/src/controllers/paymentController.ts:69-75` |
| **ActionLog `performedBy` type** | Typed as `ObjectId` (required) but `userId` string passed from JWT payload — runtime error risk | `server/src/models/ActionLog.ts:8`, `agentService.ts:253-264` |
| **Default Vite styles conflict** | `style.css` is Vite default template CSS — conflicts with Tailwind `index.css` | `client/src/style.css` |

---

## H. TECHNICAL DEBT

| Item | Severity |
|---|---|
| **N+1 Query Pattern** — `getPayments` and `getRecoveryCases` do individual `Customer.findOne` calls for each item in a list (20 items = 40+ extra queries) | High |
| **Hardcoded payment link** — `ACTION_RESULTS.generate_payment_link` is a static demo URL string | Medium |
| **Random recovery simulation** — `Math.random()` in action executor means same action gives different outcomes each run | Medium |
| **Fallback agent is keyword-only** — only 2 hardcoded patterns matched; any other query falls through | Medium |
| **`reasoningSummary` never populated** — always "Executed N tool calls" | Medium |
| **`ANALYTICS_PROMPT` unused** — exported from systemPrompt.ts but never imported | Low |
| **Unused variable in controller** — `const user = await Customer.findOne(...)` fetched but never used in `paymentController.ts:175` | Low |
| **Seed is destructive** — deletes ALL collections on every run; not idempotent | Medium |

---

## I. AI Agent Audit

### Is It Real or Fake?

**It is REAL.** This is a genuine agentic workflow, not a chatbot wrapper.

### Detailed Assessment

| Capability | Status | Notes |
|---|---|---|
| **LLM Integration** | ✅ Real | OpenAI-compatible HTTP client; any compatible provider works |
| **Structured Outputs** | ✅ Real | Tool definitions with JSON Schema sent to LLM |
| **Tool/Function Calling** | ✅ Real | 8 tools defined and executed in proper tool-result loop |
| **Agent Loop** | ✅ Real | While-loop up to 8 iterations; breaks on `finishReason === 'stop'` |
| **Tool Selection** | ✅ Real | LLM decides via `tool_choice: auto` |
| **Recovery Case Lookup** | ✅ Real | `analyze_payment` and `recommend_recovery_action` query DB |
| **Customer Lookup** | ✅ Real | `get_customer_profile` with recent payment history |
| **Payment Lookup** | ✅ Real | `get_failed_payments` with date/amount/reason filters |
| **Recovery Scoring** | ✅ Real + Deterministic | 10+ factor scoring engine |
| **Recommended Action** | ✅ Real | Deterministic rule tree — not LLM-hallucinated |
| **Safe Action Execution** | ✅ Real | Sensitive actions require `confirmed: true` |
| **Audit Logging** | ✅ Real | Every action saved to ActionLog |
| **Confirmation Flow** | ⚠️ Partial | Backend returns flag; no frontend to handle it |
| **Tool Failure Handling** | ✅ Real | Errors caught, added to message history, loop continues |
| **Malformed LLM Output** | ⚠️ Basic | `JSON.parse` try/catch only — no deeper validation |
| **Fallback Mode** | ✅ Real | Calls real tools with keyword-based routing |
| **Prompt Structure** | ✅ Good | Identity, objectives, critical rules, tool policy, output format |
| **Hallucination Prevention** | ✅ Good | Prompt forbids inventing data; requires tool use |
| **Deterministic Business Rules** | ✅ Good | Scoring and recommendations are pure functions |
| **Agent Run Persistence** | ✅ Real | `AgentRun` saved with all tool calls, timing, status |
| **Reasoning Chain** | ❌ Missing | `reasoningSummary` always "Executed N tool calls" |
| **Streaming** | ❌ Missing | Single HTTP response only |
| **Agent `confirmed` Security** | 🔴 Issue | `confirmed: true` can be generated by LLM — not from user action |

### Critical Agent Security Issue

`execute_recovery_action` receives `confirmed` from the LLM's tool arguments. In principle, the LLM could generate `{ confirmed: true }` without any human user ever confirming. A prompt injection attack could also force this.

**Fix:** The `confirmed` flag must only be accepted from authenticated user API calls, never from LLM-generated tool arguments.

---

## J. Database Audit

### Schema Review

| Model | Assessment |
|---|---|
| **User** | Good. Argon2 hash stored as `passwordHash`. Role enum. Notification preferences. Missing: `lastLoginAt`, `isActive` flag. |
| **Customer** | Good. Proper LTV metrics. `riskLevel` enum. Missing: `merchantId` for multi-tenant. |
| **Payment** | Good. All statuses covered including `recovery_in_progress`. Proper indexes. Missing: `required: true` on status field. |
| **RecoveryCase** | Good. Full lifecycle: probability, priority, action, confidence, reasoning, factors, status. Missing: `agentRunId` link. |
| **AgentRun** | Good. Full tool call records with args, results, timing. Missing: conversation history, reasoning chain. |
| **ActionLog** | Good structure. **BUG:** `performedBy` typed as ObjectId but string passed from JWT. Missing: `ipAddress`, `userAgent`. |

### Relationships

- `Payment.customerId` → `Customer.customerId` (string FK — no referential integrity)
- `RecoveryCase.paymentId` → `Payment._id` (proper ObjectId ref)
- `ActionLog.performedBy` → `User._id` (ObjectId ref — **type mismatch bug**)

### Missing Models
- **Order** — No product/service context for payments
- **Merchant** — Single-tenant only
- **RecoverySchedule** — No scheduled retry tracking

### Seed Data Quality

**Realistic enough for a demo:**
- 120 customers with varied risk profiles
- 500+ payments spanning 90 days, weighted failure reasons
- Recovery cases auto-generated via real scoring engine
- Deterministic (seed `42`) = reproducible

**Gap:** Only 1 ActionLog entry seeded. Demo needs pre-populated agent runs and action history.

---

## K. Backend/API Audit

### Complete Endpoints

| Method | Route | Status |
|---|---|---|
| POST | `/api/auth/login` | ✅ Complete |
| GET | `/api/auth/me` | ✅ Complete |
| PATCH | `/api/auth/profile` | 🔴 Security issue |
| GET | `/api/auth/settings` | ✅ Complete |
| GET | `/api/health` | ✅ Complete |
| GET | `/api/dashboard/summary` | ✅ Complete |
| GET | `/api/analytics` | ✅ Complete |
| GET | `/api/audit-logs` | ✅ Admin only |
| POST | `/api/agent/chat` | ✅ Complete |
| GET | `/api/agent/runs/:id` | ✅ Complete |
| GET | `/api/payments` | ✅ Complete (priority pagination bug) |
| GET | `/api/payments/:id` | ✅ Complete |
| POST | `/api/payments/:id/analyze` | ✅ Complete |
| POST | `/api/payments/:id/message` | ✅ Complete |
| POST | `/api/payments/:id/execute` | ✅ Complete |
| GET | `/api/recovery-cases` | ✅ Complete (N+1 issue) |
| GET | `/api/recovery-cases/:id` | ✅ Complete |
| POST | `/api/recovery-cases/:id/analyze` | ✅ Complete |
| POST | `/api/recovery-cases/:id/approve` | ✅ Complete |
| POST | `/api/recovery-cases/:id/execute` | ✅ Complete |
| POST | `/api/recovery-cases/demo-scenario` | ✅ Complete |
| GET | `/api/customers` | ✅ Complete |
| GET | `/api/customers/:id` | ✅ Complete |

### Design Quality
- Consistent `{ success: true, data }` / `{ success: false, error }` envelope
- Proper HTTP status codes
- Zod validation on all inputs
- Controller → Service → Model separation

---

## L. Frontend Audit

### Current State: DEFAULT VITE STARTER

The `client/src/main.ts` is the Vite starter template:
- Renders Vite logo, TypeScript logo, hero image
- Click counter button
- Links to Vite documentation

**The React application has never been started.** `index.html` references `main.tsx` but only `main.ts` exists — this causes a build error.

### Infrastructure Ready for Frontend Work

- `index.css` — Tailwind + custom component classes (`card`, `btn-primary`, `input`, `badge`)
- `tailwind.config.js` — custom `brand` color palette (blue), Inter font, `fade-in`/`slide-up` animations
- `vite.config.ts` — React plugin, API proxy to localhost:5000
- All React dependencies installed: React 18, React Router 7, TanStack Query 5, Recharts, Lucide React — **none used**

### Missing (Everything)

Login page, Dashboard, Payments list, Recovery cases, Customer list, AI Agent chat, Audit log, Navigation, API client, Auth context, Loading/error states, Toast notifications.

---

## M. Security Audit

| Category | Finding | Severity |
|---|---|---|
| **Passwords** | Argon2 — excellent | ✅ |
| **JWT** | Signed, validated via middleware | ✅ |
| **Role Authorization** | `authorize()`, `requireAdmin()` enforced | ✅ |
| **CORS** | Restricted to CLIENT_URL | ✅ |
| **Helmet** | Applied | ✅ |
| **Rate Limiting** | Global 900s window, max 200 req | ✅ |
| **Input Validation** | Zod on all endpoints | ✅ |
| **Profile Update `$set`** | Raw body → MongoDB `$set` allows role/passwordHash injection | 🔴 Critical |
| **Agent `confirmed` from LLM** | LLM can self-confirm sensitive actions | 🔴 High |
| **JWT Secret minimum** | Zod requires 16 chars; should be 32+ | ⚠️ |
| **Docker JWT fallback** | Weak default secret in docker-compose | ⚠️ |
| **No HTTPS** | Plain HTTP — needs reverse proxy for TLS | ⚠️ |
| **Error Messages** | Generic "Invalid credentials" — no field leaking | ✅ |

---

## N. Testing Audit

### Current Tests (8 tests total)

`recovery.test.ts`: high-score calculation, low-score calculation, retry action, payment link action, Argon2 hash/verify, probability classification

`api.test.ts`: health check, login validation, dashboard requires auth, dashboard with auth

### Coverage Gaps

| Area | Coverage |
|---|---|
| Recovery Engine | Partial (4 cases, no edge cases) |
| Payment Controller | None |
| Recovery Controller | None |
| Agent Service | None |
| Action Executor | None |
| Analytics Service | None |
| Customer Controller | None |
| AI Provider | None |

**Overall: ~5–10% of meaningful code paths covered.**

---

## O. Deployment Audit

### Docker Status

| Component | Status |
|---|---|
| `server/Dockerfile` | ✅ Multi-stage, `npm ci --omit=dev` |
| `client/Dockerfile` | ✅ Multi-stage, nginx serving |
| `docker-compose.yml` | ✅ MongoDB health check, server depends on DB |
| `nginx.conf` | ✅ API proxy + SPA fallback |

### Production Blockers

1. **Frontend not built** — `main.tsx` doesn't exist; `vite build` fails
2. **No `AI_API_KEY`** — real demo needs LLM key
3. **No SSL/TLS** — plain HTTP only
4. **Argon2 on Alpine** — may need build tools (`libc` compatibility) — verify `node:20-alpine` build succeeds
5. **Seed is destructive** — can't safely re-run against a live database

---

## P. 0–100 Readiness Scores

| Category | Score | Reasoning |
|---|---|---|
| **Overall Functionality** | 42/100 | Backend complete; zero usable frontend UI |
| **AI/Agent Quality** | 78/100 | Real loop, 8 tools, deterministic engine, fallback, audit trail. Missing: reasoning capture, streaming, confirmation security fix |
| **Backend Architecture** | 74/100 | Clean separation, typed interfaces, Zod. Penalized for N+1, profile security hole |
| **Database** | 70/100 | 6 well-designed models, proper indexes. Missing: Orders, multi-tenancy, migration system |
| **API Quality** | 72/100 | Consistent envelope, proper codes, complete CRUD. Penalized for pagination bug, N+1, security issue |
| **Frontend Quality** | 2/100 | Tailwind config ready. UI: 0% |
| **Security** | 55/100 | Strong auth stack. Two critical issues: `$set` injection, agent `confirmed` from LLM |
| **Testing** | 12/100 | 8 tests, happy paths only |
| **Deployment Readiness** | 45/100 | Docker is good; client build will fail |
| **Razorpay AI Builder Demo Readiness** | 28/100 | Backend story is impressive but invisible without a frontend |

---

## Q. Prioritized Roadmap

### P0 — Critical / Blocking

**[P0-1] Build the React Frontend**
- Why: Cannot demo without UI; all backend work is invisible
- Files: `client/src/` (new), fix `client/index.html` main.tsx ref
- Complexity: High (1–3 days)
- Impact: Transforms project from backend-only to demonstrable product

**[P0-2] Fix Profile Update `$set` Vulnerability**
- Why: Analyst can overwrite their own `role` or `passwordHash`
- File: `server/src/controllers/authController.ts:27`
- Complexity: Trivial (5 min)

**[P0-3] Fix Agent Confirmation Security**
- Why: LLM can self-confirm sensitive financial actions
- Files: `agentTools.ts:160-167`, `agentService.ts`
- Fix: Strip `confirmed` from tool args; confirmation only via separate user API call

### P1 — Very Important

**[P1-1] Fix N+1 Query Pattern**
- Files: `paymentController.ts:53-67`, `recoveryController.ts:46-52`
- Fix: Batch lookups — `Customer.find({ customerId: { $in: ids } })`

**[P1-2] Fix Priority Filter Pagination Bug**
- File: `paymentController.ts:69-75`
- Fix: Apply priority filter at DB query level, not in-memory

**[P1-3] Seed More Realistic Demo History**
- File: `server/src/scripts/seed.ts`
- Fix: Add 5–10 pre-seeded AgentRun records + 20+ ActionLog entries

**[P1-4] Fix ActionLog `performedBy` Type Mismatch**
- Files: `ActionLog.ts:8`, `agentService.ts:253-264`
- Fix: Cast userId string to ObjectId or change schema to accept string

### P2 — Important

**[P2-1] Capture Real Agent Reasoning Summary**
- File: `agentService.ts:258`
- Fix: Extract tool chain as narrative or ask LLM for a reasoning summary post-loop

**[P2-2] Add Agent Streaming (SSE)**
- Impact: Progressive tool-call display is the most impressive demo feature

**[P2-3] Add `agentRunId` to RecoveryCase**
- Links agent analysis to recovery case for full traceability

**[P2-4] Open Audit Log to Analyst Role**
- Route change + new frontend page

**[P2-5] Improve Fallback Agent (more query patterns)**
- File: `agentService.ts:136-232`

### P3 — Nice to Have

- Add `Order` model for payment context
- Simulated email delivery confirmation (show "sent" in UI)
- Recovery trend chart (data already exists in analytics service)
- Server-side conversation persistence for agent

### P4 — Optional Polish

- Webhook ingestion endpoint (simulate Razorpay webhook)
- Multi-tenant Merchant model
- Password reset flow
- Export audit logs to CSV
- Dark mode
- Prometheus metrics

---

## R. Recommended Implementation Order

```
Phase 1 — Fix trivial bugs (30 min):
  - Fix profile update $set vulnerability
  - Fix ActionLog performedBy type
  - Fix priority filter pagination

Phase 2 — Build the frontend (primary effort):
  a. main.tsx + App.tsx with React Router
  b. Auth context + API client
  c. Login page
  d. Dashboard (KPI cards + charts)
  e. Payments list with filters
  f. Recovery cases list
  g. AI Agent chat (the crown jewel)
  h. Recovery case detail + action execution UI
  i. Audit log page

Phase 3 — Agent improvements:
  a. Fix agent confirmation (user-side only)
  b. Add streaming (SSE)
  c. Capture real reasoning summary

Phase 4 — Seed improvements:
  - Pre-seed agent runs and action history

Phase 5 — Performance:
  - Fix N+1 with batch DB lookups
```

---

## S. Top 5 Changes to Maximize the Razorpay AI Builder Demo

### 1. Build the Frontend — Dashboard + Agent Chat UI
The backend is genuinely impressive and needs a face. Without a UI, nothing can be shown. The Dashboard and AI Agent chat interface tell the story — build those first.

### 2. Add Agent Streaming + Tool Call Visualization
Watching the agent think in real-time — calling `get_failed_payments`, then `calculate_recovery_probability`, then recommending an action — is far more impressive than a static response after a 5-second wait. Progressive streaming with tool call badges is the single best UX improvement.

### 3. Pre-seed Realistic Demo History
Start with 10 already-executed agent runs, 50+ action log entries, 3–5 recovered payments. Nothing kills a demo like an empty audit log. The backend already tracks all of this; the seed just needs more data.

### 4. Fix Agent Confirmation Security + Build Confirmation UI
The **"Agent recommends action → Human approves → Agent executes"** flow is the core fintech safety story. Building the confirmation dialog properly — showing the recommendation, reasoning, and requiring explicit "Approve" — demonstrates real-world guardrails that enterprise payment processors need to see.

### 5. Add Explainability: Scoring Factors + Tool Chain Display
Surface `probabilityFactors` (positive/negative factors from the scoring engine) visually. Show the tool call chain for each agent run. This transforms the recovery score from a black-box number into a transparent, auditable decision — the strongest argument for why a business would trust this system with real money.

---

## Appendix: Quick Reference

### Demo Credentials (after seed)
- Admin: `admin@recoverai.demo` / `RecoverAI@Demo2026`
- Analyst: `analyst@recoverai.demo` / `RecoverAI@Demo2026`

### Key Environment Variables
```
MONGODB_URI=mongodb://localhost:27017/recoverai
JWT_SECRET=<32+ char secret>
AI_API_KEY=<OpenAI or compatible key>  # optional — fallback mode works without it
AI_MODEL=gpt-4o-mini
DEMO_MODE=true
```

### Recovery Action Logic
| Action | Trigger |
|---|---|
| `retry_payment` | Score >= 81, attempt = 1 |
| `send_reminder` | Score 40–60 or insufficient_funds |
| `generate_payment_link` | card_expired + score >= 40 |
| `offer_discount` | Score >= 61, amount >= Rs 10,000 |
| `escalate_to_human` | High-value + low score, or score < 40 |
| `no_action` | Score < 20 |

## 👨‍💻 Author

**Atul Chaudhary**