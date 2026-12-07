# SYNCORA — Websites That Resume Themselves

**SNH'26 · Web Development Track · Problem Statement SNH-WD-01 (StateSync Web)**

SYNCORA is a cross-device workspace that remembers **exactly where you stopped**.
If you switch device, lose internet, close the browser, refresh, or crash, SYNCORA
rebuilds your working state: the page you were on, your workflow step, your unsaved
work, your components and your calculations. It restores working context, not just saved data.

| | |
|---|---|
| **Author** | Ishma TP |
| **Track** | SNH'26 — Web Development |
| **Project ID** | SNH-WD-01 |
| **Live website** | https://syncora-wine.vercel.app |
| **Backend API** | https://syncora-backend-zqs8.onrender.com |
| **Demo video** | https://youtu.be/5nnxGDrAFdo?si=7gJA0Rmx6CxZ25mo|

---

## ⚠️ Read this first: how to open the live demo

The live demo runs on **free hosting**, so the first visit can be slow. The app works
only when **all three parts are awake**: the frontend (Vercel), the backend (Render)
and the database (Neon PostgreSQL).

| Part | Host | What can happen |
|---|---|---|
| Frontend | Vercel | Always available |
| Backend | Render (free) | Goes to sleep after about 15 minutes without requests. The first request can take **30–60 seconds**. |
| Database | Neon (free) | Pauses its compute after a few minutes without use. It wakes automatically on the first backend request, which adds a short delay. |

**Before testing the live site, wake the backend and database:**

1. Open this link in a browser tab and wait until you get a response:
   **https://syncora-backend-zqs8.onrender.com/api/health**
2. A response means the backend is awake and running.
3. Then open **https://syncora-wine.vercel.app** and log in.

If login says _"Failed to fetch"_ or hangs, wait one minute and try again. The backend is
still waking up.

> The Neon database project must stay active in the Neon console for the deployed app to
> work. If the Neon project is deleted or suspended, login and sync stop working.

**Demo account** (optional, create this before submitting):

```
Email:    demo@syncora.com
Password: (add a throwaway password here — do not reuse a real one)
```

---

## 1. The problem

Modern web apps lose context when users change devices, lose connectivity, close the
browser, switch tabs, crash, or return after several days. Saved data alone does not bring
back the exact point where the user stopped.

**Goal of SNH-WD-01:** reconstruct a user's complete working state across devices.

## 2. Our solution

SYNCORA captures the workspace state automatically, stores it, synchronizes it between
devices in real time, and rebuilds it on any device after an interruption.

On the Sessions page, the app shows a **"Continue where you left off"** card, for example:

> *You were editing the dashboard, at workflow Step 2, with 45 characters of unsaved work.*

From there the user can **Resume workspace** or **Start Fresh**.

### How we meet the expected outputs

| Expected output (SNH-WD-01) | How SYNCORA does it |
|---|---|
| **State capture** | Active tab, workflow step, unsaved notes, dashboard components, selected component, temporary calculations and the unfinished workflow draft are captured automatically, with no save button. |
| **State synchronization** | Changes are sent as events over REST and WebSocket (STOMP) and appear on other devices within seconds. |
| **Conflict resolution** | A three-way comparison against a baseline detects competing edits. The user chooses **Keep My Version** or **Use Other Device's Version**. |
| **Cross-device recovery** | Opening the same account on a new device shows the recovery card (tab, step, unsaved work, last device) and restores the full workspace. |
| **Offline / online transition** | Edits made offline are stored in IndexedDB and queued. When the connection returns, they sync. An event leaves the queue only after the server confirms it. Missed events are fetched in order after reconnecting. |
| **Restoration of unfinished workflows** | The workflow step and the draft task (name, assignee, description, progress) are stored and restored. |

State that is restored also includes **navigation state** (active tab) and **permissions**
(per-device **Editor** or **View only** access).

## 3. Features

- **Authentication:** register and login with JWT-protected APIs.
- **Workspaces (sessions):** create, list and reopen workspaces.
- **Dashboard Builder:** add KPI, chart and table components, and select one.
- **Temporary Calculations:** a scratch area whose results are restored.
- **Unfinished Workflow:** task name, assignee, description and progress.
- **Workspace Notes:** free text that is captured while you type (unsaved work).
- **Real-time sync:** WebSocket (STOMP) updates between browsers and devices.
- **Offline support:** IndexedDB event queue, a local recovery snapshot and a PWA service worker.
- **Recovery preview:** "Continue where you left off" with Resume and Start Fresh.
- **Conflict panel:** shows competing versions and lets the user decide.
- **Permissions:** switch a device between **Editor** and **View only**. Editing is blocked in View only mode.
- **Security:** JWT authentication, protected endpoints and session ownership checks.

## 4. Architecture

```mermaid
flowchart LR
    U[User workspace<br/>notes, workflow, UI state] --> F[Frontend<br/>React + TypeScript + Vite]
    F -- REST + JWT --> B[Backend<br/>Java 17 + Spring Boot]
    F <-- WebSocket / STOMP --> B
    B --> D[(PostgreSQL<br/>Neon)]
    F --> L[(Browser storage<br/>IndexedDB + local snapshot)]
```

**How it works**

1. The frontend records each change as an **event** (with a sequence number) and updates
   local storage.
2. If the device is online, the event goes to the backend over WebSocket or REST.
   If offline, it waits in the IndexedDB queue.
3. The backend stores the event and periodic **snapshots** in PostgreSQL and
   broadcasts the event to other devices on the same session.
4. On reconnect, the frontend sends its queue and asks for **missing events** after its
   last known sequence number.
5. On a new device, the backend restores the latest snapshot plus later events, which
   rebuilds the workspace.

## 5. Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, React Router, Zustand, plain CSS |
| Offline / PWA | Dexie (IndexedDB), vite-plugin-pwa (service worker) |
| Real-time | STOMP over WebSocket (`@stomp/stompjs`) |
| Backend | Java 17, Spring Boot 4, Spring Security, Spring Data JPA, Spring WebSocket |
| Authentication | JWT (jjwt) |
| Database | PostgreSQL (Neon in production) |
| Testing | Vitest (frontend), Spring Boot Test (backend) |
| Hosting | Vercel (frontend), Render with Docker (backend), Neon (database) |

## 6. Project structure

```
SYNCORA/
├── backend/                      Spring Boot API
│   ├── Dockerfile                Container build used by Render
│   ├── pom.xml
│   └── src/main/java/syncora_backend/
│       ├── controller/           REST + WebSocket controllers
│       ├── service/              Auth, JWT, sessions, events, snapshots, devices
│       ├── entity/               User, Session, Event, Snapshot, Device
│       ├── repository/           Spring Data JPA repositories
│       ├── config/               Security, CORS, WebSocket, JWT filter
│       └── dto/                  Request objects
├── frontend/                     React app
│   ├── public/_redirects         Single-page-app routing (Netlify)
│   ├── vercel.json               Single-page-app routing (Vercel)
│   └── src/
│       ├── pages/                Auth, Sessions, Workspace
│       ├── components/           Charts, reports panel, brand mark
│       ├── services/             Sync, recovery, conflict and offline logic
│       ├── db/                   IndexedDB (Dexie) schema
│       ├── store/                Auth state
│       ├── hooks/                Network status
│       ├── types/                Workspace and conflict types
│       └── config.ts             API / WebSocket URLs from VITE_API_URL
└── .env.example                  Example environment variables (no secrets)
```

## 7. API overview

All endpoints except `/api/auth/**` and `/api/health` need `Authorization: Bearer <JWT>`.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Log in and receive a JWT |
| GET | `/api/health` | Health check (public) |
| POST / GET | `/api/sessions` | Create and list workspaces |
| GET | `/api/sessions/{sessionId}` | Get one workspace |
| POST / GET | `/api/events` | Store events |
| GET | `/api/events/session/{sessionId}` | List events for a session |
| GET | `/api/events/session/{sessionId}/missing` | Events missed after a sequence number |
| GET | `/api/snapshots/session/{sessionId}/latest` | Latest snapshot |
| GET | `/api/snapshots/session/{sessionId}/restore` | Rebuild the workspace state |
| GET | `/api/devices/{deviceId}` | Device details |
| PUT | `/api/devices/{deviceId}/access` | Set Editor or View only |
| WS | `/ws` | STOMP endpoint. Clients send to `/app/sync/{sessionId}` and subscribe to `/topic/...` |

## 8. Run locally

### Prerequisites

- Node.js 20 or newer
- Java 17
- PostgreSQL 14 or newer (local) or a free Neon database

### 1. Clone

```bash
git clone https://github.com/ishma376/SYNCORA.git
cd SYNCORA
```

### 2. Create the database

Create a local PostgreSQL database named `syncora_db` and a user, for example:

```sql
CREATE DATABASE syncora_db;
CREATE USER syncora_user WITH PASSWORD 'choose_a_password';
GRANT ALL PRIVILEGES ON DATABASE syncora_db TO syncora_user;
```

Tables are created automatically on first start (`ddl-auto=update`).

### 3. Environment variables (backend)

Copy the values from `.env.example` and set them in your terminal or IDE run configuration.
Spring Boot does **not** read `.env` files by itself.

| Variable | Meaning | Example |
|---|---|---|
| `DB_URL` | JDBC URL (must start with `jdbc:`) | `jdbc:postgresql://localhost:5432/syncora_db` |
| `DB_USER` | Database user | `syncora_user` |
| `DB_PASSWORD` | Database password | _your password_ |
| `JWT_SECRET` | Secret used to sign tokens (**at least 32 characters**) | _a long random string_ |
| `APP_ORIGIN` | Frontend URL allowed by CORS (no trailing `/`) | `http://localhost:5173` |
| `PORT` | Server port (optional) | `8080` |

Generate a strong `JWT_SECRET`:

```bash
openssl rand -base64 48
```

### 4. Start the backend

Windows PowerShell:

```powershell
$env:DB_PASSWORD="your_password"
$env:JWT_SECRET="a_long_random_string_of_32_or_more_characters"
cd backend
./mvnw spring-boot:run
```

macOS / Linux:

```bash
export DB_PASSWORD="your_password"
export JWT_SECRET="a_long_random_string_of_32_or_more_characters"
cd backend
./mvnw spring-boot:run
```

The API starts on `http://localhost:8080`. Check `http://localhost:8080/api/health`.

### 5. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The frontend uses `http://localhost:8080` unless you set
`VITE_API_URL` in `frontend/.env`.

### 6. Tests and build

```bash
cd frontend
npm test          # Vitest (conflict resolution tests)
npm run build     # Type-check and production build

cd ../backend
./mvnw test       # Backend tests
```

## 9. Deployment (what we used)

The database must exist first, then the backend, then the frontend.

### Database — Neon

1. Create a free Neon project.
2. Copy the host, database name, user and password from **Connect**.
3. Build `DB_URL` from the host. It starts with `jdbc:` and has no user or password inside:
   ```
   jdbc:postgresql://<NEON-HOST>/<DB-NAME>?sslmode=require
   ```

### Backend — Render (Docker)

| Setting | Value |
|---|---|
| Root directory | `backend` |
| Runtime | Docker |
| Health check path | `/api/health` |

Environment variables on Render:

| Key | Value |
|---|---|
| `DB_URL` | the Neon JDBC URL above |
| `DB_USER` | Neon user |
| `DB_PASSWORD` | Neon password |
| `JWT_SECRET` | random string, **32 characters or more** |
| `APP_ORIGIN` | your exact Vercel URL, with no trailing `/` |
| `JAVA_TOOL_OPTIONS` | `-Xmx350m` (keeps memory low on the free plan) |

### Frontend — Vercel

| Setting | Value |
|---|---|
| Root directory | `frontend` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment variable | `VITE_API_URL` = your Render URL, with no trailing `/` |

`frontend/vercel.json` sends every route to `index.html`, so refreshing a page does not
give a 404. After changing `VITE_API_URL`, **redeploy** on Vercel, because the value is
built into the site.

## 10. Demo flow (what the jury should notice)

1. **Start working.** Log in, create a workspace, and add notes, a component, a calculation and a workflow task. Do not press a save button.
2. **Switch device.** Open the same account on a second browser or phone and see the changes appear.
3. **Go offline.** Turn the network off on the first device and keep editing. Refresh and see that the work is still there.
4. **Reconnect.** Turn the network on and watch the queued changes sync.
5. **Resolve a conflict.** Edit the same note on both devices, then choose **Keep My Version** or **Use Other Device's Version**.
6. **Resume.** Log in on a device that was not used. On the Sessions page, read the "Continue where you left off" card and click **Resume workspace**.
7. **Permissions.** Switch a device to **View only** and see that editing is blocked.

## 11. Security and secrets

- Passwords and the JWT secret are **never stored in this repository**. The backend reads
  them from environment variables (`DB_PASSWORD`, `JWT_SECRET`).
- `.env` files are listed in `.gitignore`. Only `.env.example` (fake values) is committed.
- All data endpoints require a valid JWT, and users can only access their own sessions.
- Only `VITE_API_URL` (a public URL) is used in the frontend build. No secret ever goes in a `VITE_` variable.

## 12. Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| Login shows **"Failed to fetch"** | The backend is asleep, so open `/api/health` and wait. If the browser console says **CORS**, set `APP_ORIGIN` on Render to the exact Vercel URL (no trailing `/`) and redeploy. |
| Page calls `localhost:8080` in production | `VITE_API_URL` was empty during the build. Set it in Vercel and redeploy. |
| Backend crashes with **WeakKeyException** | `JWT_SECRET` is shorter than 32 characters. Use a longer one. |
| Backend cannot connect to the database | Check that `DB_URL` starts with `jdbc:postgresql://`, ends with `?sslmode=require`, and that `DB_USER` and `DB_PASSWORD` are correct. |
| First request takes about a minute | Free hosting is waking up (Render and Neon). Wait and retry. |
| 404 when refreshing a page | `vercel.json` is missing from `frontend/`. |

## 13. Future improvements

- Role-based sharing between different users on one workspace
- Richer dashboard component types and layouts
- Automated end-to-end tests for the two-device scenarios
- Paid hosting tier to remove cold starts

## 14. Author

**Ishma TP** — SNH'26 Web Development Track, SNH-WD-01

Built for the **SpectoV National Hackathon (SNH'26)**.
