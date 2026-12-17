# CodeDuo — 1-on-1 Mentor–Student Platform

A real-time 1-on-1 mentorship web platform where a mentor and a student can join a private session, video call in real time, chat via messages, and collaboratively edit code in a shared Monaco editor.

---

## Core Features

- **Role-Based Auth (Supabase Auth + JWT):** Signup & Login as **Mentor** or **Student** with JWKS verification across Express REST & Socket.io handshakes.
- **1-on-1 Session Management:** Mentors create sessions and share invite links; students join via room code or link with strict 2-participant enforcement.
- **Real-Time Shared Code Editor:** Monaco Editor with throttled Socket.io code sync (`last-write-wins`), synced language selector, light/dark theme sync, font-size controls, copy, and reset.
- **Persistent Session Chat:** Collapsible right-side chat panel with user & system messages persisted in PostgreSQL, timestamps, and unread badge when collapsed.
- **1-on-1 WebRTC Video & Audio Call:** Peer-to-peer WebRTC with public STUN servers, mic mute/unmute, camera toggle, synced peer media indicators, and graceful permission fallbacks.
- **Reconnect & Lifecycle Handling:** Automatic JWT refresh on socket reconnect, code/chat hydration on page refresh, idle session timeout cleanup, and Mentor session-end summary modal.

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["Frontend (React + Vite + Tailwind)"]
    UI["Dashboard & Session Room"]
    Monaco["Monaco Shared Editor"]
    WebRTC["WebRTC PeerConnection"]
    ChatUI["Session Chat Panel"]
  end

  subgraph Server["Backend (Node.js + Express + Socket.io)"]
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

- **Frontend:** Vite, React 19 (JavaScript), Tailwind CSS v4, `@monaco-editor/react`, `socket.io-client`, `react-router-dom`, `axios`, `react-hot-toast`
- **Backend:** Node.js, Express.js, Socket.io, `@supabase/supabase-js`, `jose` (JWKS verification)
- **Database & Auth:** Supabase (PostgreSQL + Auth + RLS)
- **Deployment:** Vercel (Frontend) + Railway / Render (Backend)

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
│   ├── src/
│   │   ├── components/
│   │   │   ├── Cards/
│   │   │   ├── Chat/SessionChatPanel.jsx
│   │   │   ├── Editor/SharedCodeEditor.jsx
│   │   │   ├── Inputs/
│   │   │   ├── Sessions/CreateSessionModal.jsx
│   │   │   ├── Video/VideoCallPanel.jsx
│   │   │   ├── layouts/
│   │   │   ├── ErrorBoundary.jsx
│   │   │   ├── Modal.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   └── ThemeToggle.jsx
│   │   ├── context/
│   │   ├── lib/
│   │   ├── pages/
│   │   └── utils/
│   ├── vercel.json
│   └── package.json
└── README.md
```

---

## Local Setup

1. **Supabase Setup:**
   - Open your Supabase Dashboard → **SQL Editor** and execute [`backend/supabase/schema.sql`](backend/supabase/schema.sql).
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
3. **Start Backend:**
   ```bash
   cd backend
   npm install
   npm run dev
   ```
4. **Start Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

---

## Production Deployment

1. **Backend (Railway or Render):**
   - Root directory: `backend`
   - Build command: `npm install`
   - Start command: `npm start`
   - Environment variables: `PORT`, `CLIENT_URL` (your Vercel URL, comma-separated if multiple), `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL`
2. **Frontend (Vercel):**
   - Root directory: `frontend` (SPA routing configured via `frontend/vercel.json`)
   - Build command: `npm run build` · Output directory: `dist`
   - Environment variables: `VITE_API_URL`, `VITE_SOCKET_URL` (your Railway/Render backend URL), `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`

---

## Deliverables

- **Live Demo URL:** _Add deployed Vercel URL here_
- **Demo Video:** _Add 2–3 min walkthrough link here_
- **Screenshots:** _Add Auth / Dashboard / Live Session screenshots here_
