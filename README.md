# PeaceNet Kenya — Full-Stack Hybrid MERN Platform (1+1=3 Peace Operations)

PeaceNet Kenya (Peace and Development Network Trust) connects community-based field monitors, Civil Society Organizations (CSOs), inter-faith councils, persons with disabilities (PWDs), youth networks, and county/national policy actors across all 47 Kenyan counties using a **1+1=3 Collision Architecture**:

- **[Ground-Level SMS/Offline Field Reports] + [Interactive Kenya 47-County Map]** = Coordinated Local De-escalation & Early Response
- **[Cross-Sector CSOs, CBOs & Faith Coalitions] + [Shared Teamwork Workspaces]** = Accelerated Peacebuilding & Resource Mobilization
- **[Inclusive Community Dialogue Forums] + [Structured Policy & Action Research]** = Evidence-Backed, People-Centred Governance Reform
- **[Peacebuilding Activity Data] + [Local Sustainability & Resilience Indicators]** = Transparent Impact Intelligence for Communities & Partners

---

## Full-Stack Architecture (Hybrid MERN)

| Layer | Technology | Location |
|---|---|---|
| **Database** | MongoDB Atlas + Mongoose 8 (15 models, GeoJSON `2dsphere` indexes) | `server/src/models/` |
| **Backend API & Auth** | Express.js + JWT HttpOnly Cookies + RBAC + Multer Media Uploads | `server/src/routes/` |
| **Realtime Engine** | Socket.io + Server-Sent Events (SSE) fallback | `server/src/server.js` |
| **Frontend & PWA** | Next.js 15 (App Router) + React 19 + Tailwind CSS v4 + IndexedDB Offline Outbox | `app/`, `components/`, `lib/` |
| **AI Services** | Server-side Gemini API (`/api/policy-assistant`, `/api/transcribe`) | `app/api/` |

---

## Quick Start (MongoDB Atlas + Full-Stack Dev)

### 1. Configure Environment Variables
Copy both environment templates:
```bash
cp .env.example .env.local
cp server/.env.example server/.env
```
Edit `server/.env` and paste your **MongoDB Atlas** connection string into `MONGO_URI` plus a strong `JWT_SECRET`:
```bash
MONGO_URI="mongodb+srv://<user>:<password>@<cluster>.mongodb.net/peacenet_kenya?retryWrites=true&w=majority"
JWT_SECRET="replace_with_a_long_random_secret_at_least_32_characters"
```

### 2. Install Frontend & Backend Dependencies
```bash
npm run install:all
```

### 3. Seed MongoDB Atlas (Optional — Auto-Seeds on First Boot)
```bash
npm run seed
```
This idempotently seeds organizations, 47-county demonstration reports, peace map events, coalition projects, forums, metrics, Nerve Centre alerts, workspace chat history, and 4 demo accounts (default password `PeaceNet2026!`):
- `monitor@peacenetkenya.org` (`field_monitor`)
- `partner@peacenetkenya.org` (`cso_partner`)
- `researcher@peacenetkenya.org` (`policy_researcher`)
- `admin@peacenetkenya.org` (`admin`)

### 4. Start Both Express API (Port 5000) & Next.js Web App (Port 3000)
```bash
npm run dev
```
Open `http://localhost:3000`. Next.js automatically proxies all `/api/*` requests to Express on `http://127.0.0.1:5000` so JWT HttpOnly cookies work same-origin seamlessly, while Socket.io streams live updates from port `5000`.

---

## Key Capabilities
- **Monitor & Survivor Safety**: Server-side & client-side Kenyan PII scrubbing (`+2547...`, `07...`, `01...`, emails, National IDs), on-device EXIF/GPS photo stripping before `/api/media/upload`, client-side WebCrypto AES-GCM 256 GBV Vault with owner-scoped MongoDB ciphertext storage + `Shift+Esc` Quick Exit, and an append-only safeguarding audit trail.
- **Offline-First Rural PWA**: IndexedDB outbox + Service Worker caches county data and flushes queued reports, task updates, forum voices, and SMS drafts idempotently via `POST /api/sync/batch` on reconnect.
- **Nerve Centre & Africa's Talking Gateway**: Inbound SMS/USSD webhook (`POST /api/webhooks/sms`) persists scrubbed alerts to MongoDB and broadcasts via Socket.io; outbound emergency SMS (`POST /api/sms/dispatch`) enforces RBAC and persists delivery receipts (live or deterministic sandbox).

---

## Verification & Testing
```bash
# Run both Express backend tests and Next.js domain unit tests
npm test

# Type-check & production build
npm run lint
npm run build
```
