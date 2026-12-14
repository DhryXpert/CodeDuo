# CodeDuo — 1-on-1 Mentor–Student Platform

A real-time 1-on-1 mentorship web platform where a mentor and a student can join a private session, video call in real time, chat via messages, and collaboratively edit code in a shared Monaco editor.

## Tech Stack

- **Frontend:** Vite + React (JavaScript) + Tailwind CSS + Monaco Editor
- **Backend:** Node.js + Express.js + Socket.io + WebRTC Signaling
- **Auth & Database:** Supabase (Auth + PostgreSQL)

## Monorepo Structure

```text
CodeDuo/
├── backend/
│   ├── src/
│   │   ├── config/supabase.js
│   │   └── server.js
│   ├── supabase/schema.sql
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
└── README.md
```

## Local Setup

1. **Supabase Setup:**
   - Open your Supabase Dashboard → **SQL Editor** and run [`backend/supabase/schema.sql`](backend/supabase/schema.sql).
2. **Environment Variables:**
   - Copy `backend/.env.example` to `backend/.env` and fill in your Supabase URL, secret key, and JWKS URL.
   - Copy `frontend/.env.example` to `frontend/.env` and fill in your Supabase URL and publishable key.
3. **Run Backend:**
   ```bash
   cd backend
   npm install
   npm run dev
   ```
4. **Run Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
