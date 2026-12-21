# CodeDuo — 1-on-1 Mentor–Student Platform

A real-time 1-on-1 mentorship web platform where a mentor and a student can join a private session, video call in real time, chat via messages, and collaboratively edit code in a shared Monaco editor.

**Live Production URLs:**
- **Frontend (Vercel):** https://code-duo-v1.vercel.app
- **Backend API & Socket Server (Render):** https://codeduo-hi5t.onrender.com

---

## Core Features

- **Role-Based Auth (Supabase Auth + JWKS JWT):** Signup & Login as **Mentor** or **Student** with `jose` JWKS verification across Express REST routes and Socket.io handshakes.
- **1-on-1 Session Management:** Mentors create sessions with unique room codes and invite links; students join via link or room code with strict 2-participant enforcement (`waiting` → `active` → `ended`).
- **Real-Time Shared Code Editor:** Monaco Editor with 120ms throttled Socket.io code sync (`last-write-wins`), echo-loop suppression, synced language selector (`JS`, `TS`, `Python`, `Java`, `C++`, `HTML`, `CSS`), light/dark theme sync, font-size controls, copy, and reset.
- **Persistent Session Chat:** Collapsible right-side chat panel with user & system messages persisted in Supabase PostgreSQL, timestamps, auto-scroll, and unread count badge when collapsed.
- **1-on-1 WebRTC Video & Audio Call:** Peer-to-peer WebRTC with public Google STUN servers, deterministic Mentor-offerer signaling, mic mute/unmute, camera toggle, synced peer media indicators, and graceful permission fallbacks.
- **Reconnect & Lifecycle Resilience:** Automatic JWT refresh on socket reconnect, code/chat hydration on page refresh, WebRTC renegotiation, idle session inactivity cleanup, and Mentor session-end summary modal.

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["Frontend (Vercel · React + Vite + Tailwind)"]
    UI["Dashboard & Session Room"]
    Monaco["Monaco Shared Editor"]
    WebRTC["WebRTC PeerConnection"]
    ChatUI["Session Chat Panel"]
  end

  subgraph Server["Backend (Render · Node.js + Express + Socket.io)"]
    REST["REST API (/api/auth, /api/sessions)"]
    Signaling["Socket.io Rooms & WebRTC Signaling"]
    JWT["JWKS JWT Verification (jose)"]
  end

  subgraph Data["Supabase & STUN"]
    SupaAuth["Supabase Auth"]
    Postgres["PostgreSQL (profiles, sessions, messages)"]
    STUN["Google Public STUN Servers"]
  end

  UI <-->|"REST (Bearer JWT)"| REST
  Monaco <-->|"code-change / language-change"| Signaling
  ChatUI <-->|"send-message / receive-message"| Signaling
  WebRTC <-->|"SDP Offer/Answer & ICE"| Signaling
  WebRTC <-.->|"P2P Audio/Video Media"| STUN
  REST --> JWT
  Signaling --> JWT
  JWT --> SupaAuth
  REST <--> Postgres
  Signaling <--> Postgres
```

---

## Tech Stack

- **Frontend:** Vite 6, React 19 (JavaScript), Tailwind CSS v4, `@monaco-editor/react`, `socket.io-client`, `react-router-dom`, `axios`, `react-hot-toast`, `react-icons`
- **Backend:** Node.js, Express.js, Socket.io, `@supabase/supabase-js`, `jose` (JWKS JWT verification), `cors`, `dotenv`
- **Database & Auth:** Supabase (PostgreSQL + Auth + Row Level Security)
- **Hosting:** Vercel (Frontend) + Render (Backend)

---

## API & Socket Reference

### REST API Endpoints
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Health check (`{ ok, service, timestamp }`) |
| `GET` | `/api/auth/me` | Authenticated | Verify JWT and return user profile + role |
| `POST` | `/api/sessions` | Mentor | Create a new 1-on-1 session room |
| `GET` | `/api/sessions` | Authenticated | List user's sessions (`?status=waiting\|active\|ended`) |
| `GET` | `/api/sessions/:roomCode` | Participant / Student | Get session metadata & access validation |
| `POST` | `/api/sessions/:roomCode/join` | Student | Join session (enforces 1-on-1 limit, activates room) |
| `PATCH` | `/api/sessions/:roomCode/start` | Mentor | Start session & broadcast `session-started` |
| `PATCH` | `/api/sessions/:roomCode/end` | Mentor | End session, save snapshot/message, broadcast `session-ended` |
| `GET` | `/api/sessions/:roomCode/messages` | Participant | Fetch persisted chat & system message history |

### Socket.io Events
- **Room & Code:** `join-session`, `leave-session`, `sync-initial-state`, `participant-joined`, `participant-left`, `code-change`, `language-change`, `session-started`, `session-ended`, `session-error`
- **Chat:** `send-message`, `receive-message`
- **WebRTC Signaling:** `webrtc-ready`, `webrtc-offer`, `webrtc-answer`, `webrtc-ice-candidate`, `media-state-change`, `webrtc-leave`

---

## Monorepo Structure

```text
CodeDuo/
├── backend/
│   ├── src/
│   │   ├── config/supabase.js
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js
│   │   │   └── socketAuthMiddleware.js
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   └── sessionRoutes.js
│   │   ├── sockets/sessionSocket.js
│   │   ├── utils/verifyToken.js
│   │   └── server.js
│   ├── supabase/schema.sql
│   └── package.json
├── frontend/
│   ├── public/
│   │   ├── icons8-mentor-32.png
│   │   └── icons8-mentor-80.png
│   ├── src/
│   │   ├── components/
│   │   │   ├── Cards/ (CharAvatar, InfoCard)
│   │   │   ├── Chat/SessionChatPanel.jsx
│   │   │   ├── Editor/SharedCodeEditor.jsx
│   │   │   ├── Inputs/Input.jsx
│   │   │   ├── Sessions/CreateSessionModal.jsx
│   │   │   ├── Video/VideoCallPanel.jsx
│   │   │   ├── layouts/ (AuthLayout, DashboardLayout, Navbar, SideMenu)
│   │   │   ├── ErrorBoundary.jsx
│   │   │   ├── Modal.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   └── ThemeToggle.jsx
│   │   ├── context/ (ThemeContext, UserContext)
│   │   ├── lib/ (supabase.js, socket.js)
│   │   ├── pages/ (Auth/Login, Auth/SignUp, Dashboard/Home, Session/SessionRoom)
│   │   └── utils/ (apiPaths, axiosInstance, helper)
│   ├── eslint.config.js
│   ├── vercel.json
│   └── package.json
├── TODO.md          # Future roadmap (Speed, Trust, AI, Sandbox, CI/CD)
└── README.md
```

---

## Local Setup

1. **Supabase Setup:**
   - Open your Supabase Dashboard → **SQL Editor** and run [`backend/supabase/schema.sql`](backend/supabase/schema.sql).
2. **Environment Variables:**
   - `backend/.env`:
     ```env
     PORT=5000
     CLIENT_URL=http://localhost:5173
     SUPABASE_URL=https://your-project-ref.supabase.co
     SUPABASE_SECRET_KEY=your-supabase-secret-key
     SUPABASE_JWKS_URL=https://your-project-ref.supabase.co/auth/v1/.well-known/jwks.json
     ```
   - `frontend/.env`:
     ```env
     VITE_API_URL=http://localhost:5000
     VITE_SOCKET_URL=http://localhost:5000
     VITE_SUPABASE_URL=https://your-project-ref.supabase.co
     VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
     ```
3. **Run Backend & Frontend:**
   ```bash
   # Terminal 1 (Backend)
   cd backend && npm install && npm run dev

   # Terminal 2 (Frontend)
   cd frontend && npm install && npm run dev
   ```

---

## Production Deployment Summary

- **Backend (Render):** Root `backend` · Build `npm install` · Start `npm start` · Env: `NODE_ENV=production`, `CLIENT_URL=https://code-duo-v1.vercel.app`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL`.
- **Frontend (Vercel):** Root `frontend` · Framework `Vite` · Build `npm run build` · Output `dist` · Env: `VITE_API_URL`, `VITE_SOCKET_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.

---

## Future Roadmap

See [`TODO.md`](TODO.md) for the next-phase engineering plan covering performance optimization, security/TURN hardening, AI mentorship features, sandboxed code execution, and automated testing.
