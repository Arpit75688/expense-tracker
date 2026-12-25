# Expense Tracker Web App

A full-stack web app where a user can register, log in, and manage their personal expenses — add, edit and delete entries, filter by category and month, and see a monthly total with a category-wise summary.

**Tech stack:** React.js (frontend), Node.js + Express.js (REST API), JWT authentication, MongoDB with a local JSON-file fallback for zero-setup local runs.

## Features

- Register / login with JWT; passwords are stored as salted scrypt hashes, never in plain text
- Expense CRUD, scoped per user — every query filters by the logged-in user's id
- Filter expenses by category and month
- Monthly summary: total spend plus category-wise breakdown
- Server-side validation (title, amount, category, date format) with clear 400 errors
- Data layer with one interface: MongoDB when `MONGODB_URI` is set, local JSON file otherwise

## Getting started

Two terminals — backend first, then frontend:

```bash
# Terminal 1 — backend (port 4000)
cd backend
npm install
npm start

# Terminal 2 — frontend (port 5173)
cd frontend
npm install
npm run dev
```

Then open `http://127.0.0.1:5173`, register, and add an expense.

To use MongoDB instead of the local JSON file, copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI` and `JWT_SECRET` before starting the backend. Without MongoDB, data is saved in `backend/data.json`.

## Tests

```bash
cd backend && npm test
```

The test script boots the server and checks registration, expense create / filter / summary / update / delete, and the unauthenticated case.

## Project structure

- `backend/src/server.js` — API routes (auth, expenses CRUD, category filter, monthly summary), password hashing and JWT issuing
- `backend/src/store.js` — data layer; MongoDB collections or JSON file behind the same methods, so routes don't care which is active
- `backend/test-api.js` — automated API test script
- `frontend/src/App.jsx` — the whole UI: login/register form, expense form, filters, list, monthly summary (`useState` for state, `useEffect` for loading)
- `frontend/vite.config.js` — proxies `/api` calls to the backend on port 4000

## API

| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account, returns JWT |
| POST | `/api/auth/login` | Log in, returns JWT |
| GET | `/api/expenses?category=Food&month=2026-12` | List own expenses, with filters |
| POST | `/api/expenses` | Create expense |
| PUT | `/api/expenses/:id` | Update expense |
| DELETE | `/api/expenses/:id` | Delete expense |
| GET | `/api/expenses/summary/monthly?month=2026-12` | Monthly total + category-wise summary |

Expense routes require the header `Authorization: Bearer <token>`.
