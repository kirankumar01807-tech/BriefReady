# BriefReady

**Turn vague client project requests into honest, structured, and editable project briefs.**

> **Core Principle:** *"An unstated detail is never presented as fact."*

Built for the **We Code Coders Hackathon (Round 2)**.

---

## Problem Statement

Freelancers and small teams frequently receive vague, unstructured client requests (emails, chat messages, rough notes) such as *"Build a modern clothing store quickly."* Jumping straight into estimation or development forces teams to guess unstated details—leading to scope creep, mismatched expectations, missed deadlines, and costly rework.

## Solution

BriefReady takes a raw client request and produces an **evidence-verified, human-reviewable project brief** through a strict multi-step workflow:

1. **Evidence Verification (`1. Evidence Verification`):** Extracts requirements using Gemini, classifies each as **Confirmed**, **Unclear**, or **Missing**, verifies every quotation verbatim against the original client text, highlights exact source spans on click, and flags contextual vague expressions.
2. **Editable Project Brief (`2. Project Brief`):** Generates a structured 7-section project brief with a deliverables checklist, scope & exclusions, explicitly stated client responsibilities, `"To be confirmed"` placeholders for unstated timeline/budget, and up to **5 prioritised clarification questions**.
3. **Client Reply Integration:** Freelancers manually record responses received from clients externally (BriefReady does not email or message clients directly), validate whether each reply actually matches its question's topic, apply verified updates with a **Before-and-After Changes** log, and preserve all manually edited sections untouched.

---

## Key Features

- **Real Gemini AI Integration** (`@google/genai`, structured JSON output, default model `gemini-3.5-flash-lite`)
- **Deterministic Evidence Verification:**
  - Exact literal matching and whitespace/smart-quote normalization mapped back to exact character offsets (`start`, `end`, `text`).
  - Rejects approximate or fabricated quotations; automatically downgrades unverified `CONFIRMED` items to `UNCLEAR` and flags them for manual review.
  - Unconditionally strips quotations from `MISSING` requirements.
- **Click-to-Highlight Source Panel:**
  - Read-only snapshot of the original client request (never auto-modified).
  - Click any `Confirmed` or `Unclear` requirement to highlight its exact quote and auto-scroll into view, with **Prev / Next** navigation for duplicate occurrences.
  - Click any contextual vague expression to highlight its exact sentence with the vague word bolded and underlined strictly inside that sentence.
- **Contextual Vague Expression Detection:** Flags subjective terms in context (e.g., `"modern"`, `"quickly"`, `"easy to use"`, `"ASAP"` without blindly flagging domain phrases like `"fast food"`) with original sentence, rationale, and suggested clarification question.
- **Human Review Draft Controls:** Flag/unflag requirements for review, edit descriptions inline, override classifications (`AI draft: <Status>` preserved visibly), and reset to AI draft.
- **7-Section Editable Project Brief:**
  - **A. Project Overview** (flags provisional project name if unstated)
  - **B. Project Requirements** (supported categories only)
  - **C. Deliverables Checklist** (never auto-completed; check/uncheck, edit, add/delete manual deliverables)
  - **D. Scope and Exclusions** (never invents exclusions)
  - **E. Client Responsibilities** (drops any item lacking verbatim evidence)
  - **F. Timeline and Budget** (defaults unstated deadline/budget to `"To be confirmed"`)
  - **G. Clarification Questions & Client Replies** (max 5, prioritised `Critical` → `High` → `Medium`)
- **Client Reply Workflow & Association Safeguards:**
  - Record, edit, and reopen replies with `Answered` / `Pending` / `Reopened` status and progress bar (`X of Y questions answered`).
  - Deterministic topic-association check detects unrelated answers (e.g., a deadline reply placed under a tech-stack question), flags them for confirmation, and lets the user **Move to Q#** or **Keep Under Q#** without discarding any client text.
  - **Before-and-After Changes** card with `BEFORE` / `CLIENT REPLY` / `AFTER` provenance separated from original-request facts (`From Client Reply` badge).
  - User-edited brief sections are preserved untouched during client-reply updates.
- **Clipboard Export:** Copy Full Brief, Copy Deliverables, or Copy Questions in readable plain text/Markdown format.
- **Reliability & Local Persistence:**
  - Safe exponential-backoff retries with `Retry-After` handling for transient upstream errors (`429`, `500`, `502`, `503`, `504`, network resets).
  - Synchronous in-flight request guards prevent duplicate simultaneous submissions.
  - Single-workspace persistence in browser `localStorage` (`briefready_workspace_v1`).

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`) |
| Backend | Node.js (v20+), Express 5, CORS, `dotenv` |
| AI SDK | Official Google Gen AI SDK (`@google/genai`) |
| Validation | Zod |
| Persistence | Browser `localStorage` (no database, no authentication) |
| Testing | Node.js built-in test runner (`node --test`) |

---

## Architecture

```text
Browser (React + Vite + Tailwind)
  │  POST /api/analyze        (raw client request)
  │  POST /api/brief          (request + verified/reviewed analysis)
  │  POST /api/brief/update   (request + analysis + current brief + client replies)
  │  GET  /api/health         (readiness & Gemini config status)
  ▼
Express API (server/) — Zod Validation + Retry/Backoff + Secret Redaction
  │  Structured JSON call via @google/genai (GEMINI_API_KEY server-side only)
  ▼
Google Gemini API (gemini-3.5-flash-lite)
  │
  ▼
Deterministic Verification Layer (evidenceVerifier.js, replyAssociation.js)
  └─ Exact span matching, downgrade safeguards, quote stripping,
     to-be-confirmed enforcement, max-5 question cap, reply topic checks
```

---

## Project Structure

```text
briefready/
├── .env.example
├── .gitignore
├── README.md
├── client/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── index.css
│       ├── main.jsx
│       ├── components/
│       │   ├── AnalysisPanel.jsx
│       │   ├── BrandLogo.jsx
│       │   ├── Header.jsx
│       │   ├── ProjectBriefView.jsx
│       │   └── SourceEvidencePanel.jsx
│       ├── services/
│       │   └── api.js
│       └── utils/
│           ├── briefFormatters.js
│           └── clientReplyHelpers.js
└── server/
    ├── package.json
    ├── src/
    │   ├── app.js
    │   ├── index.js
    │   ├── config/
    │   │   └── env.js
    │   ├── routes/
    │   │   ├── analyze.js
    │   │   ├── brief.js
    │   │   ├── briefUpdate.js
    │   │   └── health.js
    │   ├── schemas/
    │   │   ├── analysisSchema.js
    │   │   ├── briefSchema.js
    │   │   └── briefUpdateSchema.js
    │   ├── services/
    │   │   ├── briefService.js
    │   │   ├── briefUpdateService.js
    │   │   └── geminiService.js
    │   └── utils/
    │       ├── evidenceVerifier.js
    │       ├── geminiRetry.js
    │       └── replyAssociation.js
    └── tests/
        ├── analyze.test.js
        ├── brief.test.js
        ├── briefUpdate.test.js
        ├── evidence.test.js
        └── retry.test.js
```

---

## Installation & Setup

### Prerequisites
- Node.js **v20+** and npm
- A Google Gemini API key

### 1. Configure Environment Variables

Copy `.env.example` into `server/.env` and add your Gemini API key:

```powershell
Copy-Item .env.example server\.env
```

Edit `server/.env`:

```env
PORT=5000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_TIMEOUT_MS=30000
```

> Never commit `server/.env` and never prefix `GEMINI_API_KEY` with `VITE_` or place it in `client/`.

### 2. Install Dependencies

```powershell
cd server
npm install

cd ..\client
npm install
```

### 3. Run Locally

Start the backend (`http://localhost:5000`) in Terminal 1:

```powershell
cd server
npm run dev
```

Start the frontend (`http://localhost:5173`) in Terminal 2:

```powershell
cd client
npm run dev
```

### 4. Run Tests & Production Build

```powershell
# Backend automated tests (Stages 2–6 + retry + association)
cd server
npm test

# Frontend production build
cd ..\client
npm run build
```

### 5. Deploy to Vercel (Frontend + Serverless Express API)

This repository includes [vercel.json](vercel.json), root [package.json](package.json), and [api/index.js](api/index.js) so Vercel serves both the static Vite frontend (`client/dist`) and all Express `/api/*` routes as a single same-origin deployment.

1. In **Vercel → Project Settings → General**, keep **Root Directory** empty (repository root `.` — **do not** set it to `client`).
2. In **Vercel → Project Settings → Environment Variables**, configure:
   - `GEMINI_API_KEY` *(required — server-side only)*
   - `GEMINI_MODEL` *(optional, defaults to `gemini-3.5-flash-lite`)*
   - `GEMINI_TIMEOUT_MS` *(optional, defaults to `30000`)*
   - Leave `VITE_API_BASE_URL` unset (frontend calls same-origin `/api/*`).
3. Redeploy the project. All four API endpoints (`GET /api/health`, `POST /api/analyze`, `POST /api/brief`, `POST /api/brief/update`) are routed to `api/index.js`.

---

## API Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | Returns backend status, stage, and whether `GEMINI_API_KEY` is configured (never exposes the key). |
| `POST` | `/api/analyze` | Validates `{ requestText }` (`10–20,000` chars) with Zod, calls Gemini, verifies quotes verbatim, returns structured requirements, contextual vague terms, and missing decisions. |
| `POST` | `/api/brief` | Validates `{ requestText, analysis }`, generates a verified 7-section project brief with deliverables and up to 5 prioritised clarification questions. |
| `POST` | `/api/brief/update` | Validates `{ requestText, analysis, currentBrief, editedSections, clientReplies }`, applies only answered replies, preserves user-edited sections, returns updated brief, `changeLog`, and `replyAssociations`. |

---

## Security Considerations

- `GEMINI_API_KEY` is loaded strictly on the backend via `dotenv` and is never sent to or referenced by the frontend.
- `.gitignore` excludes `.env`, `.env.local`, and `.env.*.local` (`.env.example` contains placeholders only).
- Request payloads are validated with Zod (`1mb` JSON body limit, `10–20,000` char client request limit, `4,000` char reply limit in UI helpers).
- Client input and replies are wrapped in XML tags (`<client_request>`, `<client_replies>`) and treated as untrusted data to analyse.
- Diagnostic logs redact `GEMINI_API_KEY` and never print raw `requestText`.

---

## Known Limitations

- **Single active workspace:** Browser `localStorage` stores the current project draft only (no multi-project history, database, or user accounts).
- **No external messaging:** Freelancers manually paste/record client replies received outside BriefReady.
- **No PDF export:** Clipboard export covers plain-text/Markdown copy of the full brief, deliverables checklist, and clarification questions.
- **Heuristic topic-association check:** Question-to-reply mismatch detection uses deterministic keyword rules; reviewers can always manually confirm or reassign a reply.
- **LLM output variance:** Requirement counts and phrasing can vary slightly across repeated live Gemini calls, while deterministic verification consistently enforces exact source grounding.
- **Temporary upstream `503` spikes:** Handled automatically via exponential backoff (up to 2 retries) with clear user-facing retry controls if spikes persist.
- **Upstream advisory note:** `npm audit --omit=dev` in `server/` reports an advisory for `zod <4.6.6` (`GHSA-mrhx-c7xc-m3w5`); upgrading to Zod v4 is a breaking major change deferred until post-hackathon maintenance.
