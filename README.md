<div align="center">

# 💸 RecoverAI

### Autonomous AI Agent for Failed-Payment Revenue Recovery

An AI-powered platform that analyzes failed payments, predicts how likely each one is to be recovered, and recommends (or executes) the best recovery action, with a full audit trail.

![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-Vitest-6E9F18?logo=vitest&logoColor=white)

</div>

---

## 📌 Overview

Failed payments (expired cards, insufficient funds, bank declines, network errors) silently drain revenue for subscription and e-commerce businesses. Most of these payments are recoverable, but only if the right action is taken at the right time.

**RecoverAI** tackles this with two cooperating layers:

1. **A deterministic recovery engine** that scores every failed payment from 0 to 100 using transparent, explainable factors.
2. **An LLM agent with tool calling** that lets an operator ask questions in plain English ("Which high-value payments can we recover today?") and have the agent query real data, reason over it, and propose or execute recovery actions.

The AI never makes things up on its own: every number it reports comes from a tool call against the database.

---

## ✨ Features

- 🎯 **Recovery probability scoring:** a multi-factor engine (failure reason, payment method, customer success rate, previous failures, and more) that returns a 0–100 score, a risk bucket (Low / Medium / High / Very High), and human-readable positive and negative factors.
- 🤖 **Agentic AI assistant:** a multi-turn tool-calling loop (up to 8 iterations) that works with any OpenAI-compatible API.
- 🛠️ **8 agent tools** wired to live database queries: `get_failed_payments`, `get_customer_profile`, `analyze_payment`, `calculate_recovery_probability`, `recommend_recovery_action`, `generate_recovery_message`, `execute_recovery_action`, `get_revenue_analytics`.
- 🧭 **6 recovery actions:** `retry_payment`, `send_reminder`, `generate_payment_link`, `offer_discount`, `escalate_to_human`, `no_action`.
- ✅ **Human-in-the-loop safety:** sensitive actions require explicit confirmation before they run.
- 🧪 **Works without an API key:** a demo/fallback mode still calls the real tools using keyword routing, so you can try the whole app for free.
- 📊 **Analytics dashboard:** revenue at risk, recovery trends, failure-reason and payment-method breakdowns, customer segments.
- 🧾 **Full audit log:** logins, agent chats, and every recovery action are recorded (admin only).
- 🔐 **Role-based access:** `admin` and `analyst` roles, with Argon2 password hashing and JWT auth.
- 🌱 **Realistic seed data:** about 120 customers and 520 payments with weighted failure distributions (INR amounts, Indian names) and auto-generated recovery cases.

---

## 🧱 Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Recharts, Lucide Icons |
| **Backend** | Node.js, Express, TypeScript, Mongoose, Zod |
| **Database** | MongoDB |
| **AI** | Any OpenAI-compatible chat API with function/tool calling (default: `gpt-4o-mini`) |
| **Security** | Argon2, JWT, Helmet, CORS, express-rate-limit, Zod validation |
| **Testing** | Vitest, Supertest, MongoDB Memory Server |
| **DevOps** | Docker, Docker Compose, Nginx |

---

## 🏗️ Architecture

```
HTTP Request
  → Express Router
  → Auth Middleware (JWT + roles)
  → Validation Middleware (Zod)
  → Controller
  → Service Layer
      ├── AI Agent (LLM + tool-calling loop)
      ├── Recovery Engine (deterministic scoring)
      └── Action Executor (confirmation flow + audit logging)
  → MongoDB (Mongoose)
  → JSON Response
```

### Project Structure

```
recover-ai/
├── client/                      # React + Vite frontend
│   └── src/
│       ├── components/          # UI kit (Card, Button, Badge, Table...) + layout
│       ├── contexts/            # AuthContext
│       ├── lib/                 # API client, utilities
│       └── pages/               # Dashboard, Payments, Recovery Cases, Agent,
│                                # Customers, Audit Logs, Settings, Login
├── server/                      # Express + TypeScript backend
│   ├── src/
│   │   ├── config/              # Env validation (Zod), DB connection
│   │   ├── controllers/         # Request handlers
│   │   ├── middleware/          # Auth, validation, error handling
│   │   ├── models/              # User, Customer, Payment, RecoveryCase,
│   │   │                        # AgentRun, ActionLog
│   │   ├── prompts/             # Agent system prompt
│   │   ├── routes/              # API routes
│   │   ├── scripts/seed.ts      # Database seeder
│   │   ├── services/
│   │   │   ├── ai/              # Agent loop, LLM provider, tool definitions
│   │   │   ├── analytics/       # Dashboard + trend aggregation
│   │   │   ├── auth/            # Argon2 + JWT
│   │   │   └── recovery/        # Scoring engine, analysis, action executor
│   │   └── validators/          # Zod schemas
│   └── tests/                   # Unit + integration tests
├── docker-compose.yml           # MongoDB + server + client
└── .env.example
```

---

## 🧠 How the Recovery Engine Works

Every failed payment starts at a base score of 50, then the engine adjusts it using explainable factors:

- **Failure reason:** temporary bank errors and network errors are favorable, while expired cards and hard bank declines are not.
- **Payment method:** UPI and net banking recover more easily than EMI.
- **Customer history:** historical success rate and number of previous failures.
- **Context signals:** attempt number, recency, and past recovery rate.

The result is a score from 0 to 100, a bucket (`Low`, `Medium`, `High`, `Very High`), and a list of positive and negative factors. A rule-based decision tree then maps the score and context to one of the six recovery actions. For example, an expired card leads to a payment link, while a high-probability first attempt leads to a retry.

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm
- MongoDB (local) **or** Docker
- *(Optional)* An OpenAI-compatible API key for the full AI agent

### Option 1: Run locally

```bash
# 1. Clone the repo
git clone https://github.com/atulchaudh15/recover-ai.git
cd recover-ai

# 2. Install all dependencies (root, server, client)
npm run install:all

# 3. Configure environment variables
cp .env.example .env
# edit .env (see the table below)

# 4. Seed the database with demo data
npm run seed

# 5. Start server and client together
npm run dev
```

The app runs at:

- **Frontend:** http://localhost:5173
- **API:** http://localhost:5000/api
- **Health check:** http://localhost:5000/api/health

### Option 2: Run with Docker

```bash
git clone https://github.com/atulchaudh15/recover-ai.git
cd recover-ai

# Optional: set your AI key
export AI_API_KEY=your_key_here

docker compose up --build
```

Then seed the database (the first time only):

```bash
docker compose exec server npx tsx src/scripts/seed.ts
```

Open http://localhost:5173.

> If `tsx` is not available inside the production container, run `npm run seed` locally against the Dockerized MongoDB on `localhost:27017`.

### 🔑 Demo Credentials

After seeding, sign in with:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@recoverai.demo` | `RecoverAI@Demo2026` |
| Analyst | `analyst@recoverai.demo` | `RecoverAI@Demo2026` |

> ⚠️ These are demo accounts for local use only. Change them before deploying anywhere public.

---

## ⚙️ Environment Variables

| Variable | Default | Description |
|---|---|---|
| `NODE_ENV` | `development` | Runtime environment |
| `PORT` | `5000` | API server port |
| `MONGODB_URI` | `mongodb://localhost:27017/recoverai` | MongoDB connection string |
| `JWT_SECRET` | *(dev default)* | **Change this in production** (minimum 16 characters) |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `AI_API_KEY` | *(empty)* | OpenAI-compatible API key. Leave empty to use fallback demo mode |
| `AI_MODEL` | `gpt-4o-mini` | Model name |
| `AI_BASE_URL` | `https://api.openai.com/v1` | Base URL for any OpenAI-compatible provider |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin |
| `DEMO_MODE` | `true` | Enables simulated recovery outcomes |
| `RATE_LIMIT_WINDOW_MS` | `900000` | Rate-limit window (15 min) |
| `RATE_LIMIT_MAX` | `200` | Max requests per window |

---

## 🔌 API Reference

All routes except `/api/auth/login` and `/api/health` require a `Bearer` JWT.

### Auth
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/login` | Log in and receive a JWT |
| `GET` | `/api/auth/me` | Current user |
| `PATCH` | `/api/auth/profile` | Update profile |
| `GET` | `/api/auth/settings` | App/AI configuration status |

### Payments
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/payments` | List payments (filterable, paginated) |
| `GET` | `/api/payments/:id` | Payment details |
| `POST` | `/api/payments/:id/analyze` | Run recovery analysis |
| `POST` | `/api/payments/:id/message` | Generate a recovery message |
| `POST` | `/api/payments/:id/execute` | Execute a recovery action *(admin, analyst)* |

### Recovery Cases
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/recovery-cases` | List cases |
| `GET` | `/api/recovery-cases/:id` | Case details |
| `POST` | `/api/recovery-cases/:id/analyze` | Re-analyze a case |
| `POST` | `/api/recovery-cases/:id/approve` | Approve the recommended action |
| `POST` | `/api/recovery-cases/:id/execute` | Execute an action *(admin, analyst)* |
| `POST` | `/api/recovery-cases/demo-scenario` | Run a demo scenario *(admin, analyst)* |

### Customers, Analytics and Agent
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/customers` / `/api/customers/:id` | Customers and detail |
| `GET` | `/api/dashboard/summary` | Dashboard KPIs |
| `GET` | `/api/analytics` | Trends and breakdowns |
| `GET` | `/api/audit-logs` | Audit trail *(admin only)* |
| `POST` | `/api/agent/chat` | Chat with the AI agent *(admin, analyst)* |
| `GET` | `/api/agent/runs/:id` | Inspect an agent run and its tool calls |
| `GET` | `/api/health` | DB and AI status |

---

## 🧪 Testing

```bash
npm test
```

The suite covers the scoring engine, password hashing, analytics bucketing, and API integration tests (health, validation, auth guard) using an in-memory MongoDB.

---

## 🔒 Security

- Argon2 password hashing and JWT-based authentication
- Role-based route protection (`admin` / `analyst`)
- Helmet security headers, CORS restricted to the client URL, global rate limiting
- Zod validation on request bodies, queries, and params
- Typed error handling and request-ID propagation
- Confirmation flow for sensitive recovery actions, with every action audit-logged

---

## 🗺️ Roadmap

- [ ] Real payment-gateway integration (Razorpay / Stripe) in place of simulated recovery
- [ ] Email / SMS / WhatsApp delivery for generated recovery messages
- [ ] Scheduled background agent runs
- [ ] Learn the scoring weights from historical outcomes
- [ ] Expand test coverage (controllers, agent loop)
- [ ] CI pipeline with GitHub Actions

---

## 📸 Screenshots

> Add screenshots here: Dashboard, Recovery Cases, AI Agent chat, Payment detail.

<!--
![Dashboard](docs/screenshots/dashboard.png)
![AI Agent](docs/screenshots/agent.png)
-->

---

## 👨‍💻 Author

**Atul Chaudhary**

[GitHub](https://github.com/atulchaudh15) · [LinkedIn](https://www.linkedin.com/atul-chaudhary-695073295)

---

<div align="center">

⭐ If you found this project useful, consider giving it a star!

</div>
