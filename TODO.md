# CodeDuo — Future Enhancement Roadmap (`v2.0+`)

> This roadmap captures post-MVP enhancements identified from live production testing (`code-duo-v1.vercel.app` & `codeduo-hi5t.onrender.com`) and codebase analysis across **Fast Process**, **Trust & Security**, **AI Features**, and **Platform Quality**.

---

## 1. Fast Process & Performance Optimization

- [ ] **Route-Level Code Splitting & Bundle Reduction**
  - [ ] Lazy-load `SessionRoom`, `Home`, `Login`, and `SignUp` in `frontend/src/App.jsx` using `React.lazy` + `Suspense` (reduces initial ~706 KB JS bundle on auth/dashboard routes)
  - [ ] Configure `build.rollupOptions.output.manualChunks` in `frontend/vite.config.js` to split `@monaco-editor/react`, `@supabase/supabase-js`, and `socket.io-client`
- [ ] **Backend Cold-Start Mitigation (Render)**
  - [ ] Add pre-warm ping (`GET /api/health`) when `/login` or `/dashboard` mounts so Render wakes up before form submission
  - [ ] Show non-blocking *"Waking up server..."* banner if backend requests exceed 3 seconds
  - [ ] Configure external uptime monitor (or migrate backend to always-on tier) to eliminate 30–50s free-tier cold starts
- [ ] **Fast JWT & Profile Resolution**
  - [ ] Add short-TTL (60s) in-memory LRU profile cache in `backend/src/utils/verifyToken.js` to avoid hitting Supabase Postgres on every API request
  - [ ] *(Optional)* Inject `user_role` into Supabase JWT via Custom Access Token Auth Hook
- [ ] **Low-Latency Collaborative Editing**
  - [ ] Upgrade `last-write-wins` full-text sync to incremental diffs (`diff-match-patch` or Yjs + `y-monaco` CRDT) to eliminate cursor jumps on concurrent edits
  - [ ] Add remote cursor position & selection highlight indicator per participant

---

## 2. Trust, Security & WebRTC Reliability

- [ ] **HTTP Security Headers & Hardening**
  - [ ] Install and configure `helmet` in `backend/src/server.js` (disables `X-Powered-By: Express`, enforces `X-Content-Type-Options`, `X-Frame-Options`, `HSTS`)
  - [ ] Add security headers in `frontend/vercel.json` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`)
- [ ] **Abuse Protection & Schema Validation**
  - [ ] Add `express-rate-limit` on `/api/auth`, `/api/sessions`, and Socket.io burst throttling on `send-message` / `code-change`
  - [ ] Validate all REST and Socket.io payloads with `zod` schemas
- [ ] **WebRTC TURN Server Fallback (Enterprise / College Networks)**
  - [ ] Integrate ephemeral TURN credentials endpoint (`GET /api/webrtc/ice-servers` using Metered / Cloudflare Calls / Twilio) for strict symmetric NAT traversal
  - [ ] Display live call quality indicator (`RTCStatsReport` RTT / packet loss) inside `VideoCallPanel.jsx`
- [ ] **Mentor–Student Trust & Transparency**
  - [ ] Build **Code Snapshots** UI using the existing `public.code_snapshots` table (save named milestones & compare diffs)
  - [ ] Add **Export Session** (download final code + chat transcript as `.md` or `.zip`)
  - [ ] Add Mentor profile details (skills/bio, completed sessions count) & post-session student feedback/rating modal

---

## 3. AI Mentorship Features

- [ ] **Server-Side AI Gateway (`/api/ai/*`)**
  - [ ] Add backend streaming AI route (`POST /api/ai/assist`) protected by `verifySupabaseJwt` + per-session rate limit (API keys strictly server-side)
- [ ] **In-Editor AI Code Explainer & Socratic Tutor Mode**
  - [ ] Let users select code in Monaco and click **Explain Selection** or **Ask for Hint**
  - [ ] Mentor-controlled **Socratic Mode** toggle: AI gives guiding hints & questions instead of revealing direct solutions
- [ ] **AI Code Review & Complexity Analyzer**
  - [ ] One-click panel analyzing time/space complexity, edge cases, and readability for the active language
- [ ] **Automated Post-Session Summary**
  - [ ] On Mentor ending a session, generate an AI summary from final `code_content` + `messages` (topics covered, bugs fixed, and 3 practice next steps) stored in Supabase

---

## 4. Sandboxed Execution & Core UX Enhancements

- [ ] **Code Execution Sandbox**
  - [ ] Integrate Judge0 or Piston API via `POST /api/sessions/:roomCode/run` to execute `JavaScript`, `Python`, `Java`, and `C++` safely
  - [ ] Add collapsible output terminal drawer (`stdout`, `stderr`, execution time) + **"Explain Error with AI"** quick button
- [ ] **Scheduling & Lobby Experience**
  - [ ] Add optional scheduled session date/time + `.ics` calendar invite download
  - [ ] Add subtle audio chime when a student joins a waiting room
  - [ ] Add optional screen sharing toggle in `VideoCallPanel.jsx` (post-MVP)

---

## 5. Automated Testing, CI/CD & Observability

- [ ] **Automated Test Suite**
  - [ ] Backend API & Socket.io integration tests (`vitest` / `node:test` + `supertest` + `socket.io-client`)
  - [ ] Frontend component & flow tests (`vitest` + `@testing-library/react`)
  - [ ] End-to-end Playwright suite (Auth → Create/Join Session → Code Sync → Chat → End Session)
- [ ] **GitHub Actions CI & Monitoring**
  - [ ] Add `.github/workflows/ci.yml` running `lint`, `test`, and `vite build` on every push/PR
  - [ ] Add structured backend logging (`pino`) and production error tracking (`Sentry`)
  - [ ] Complete live interactive browser & cross-network WebRTC verification + record 2–3 min Demo Video
