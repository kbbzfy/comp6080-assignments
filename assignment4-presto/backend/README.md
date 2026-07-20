# Presto backend (minimal)

Implements the REST contract in `frontend/API_CONTRACT.md`:

- `POST /admin/auth/register`
- `POST /admin/auth/login`
- `POST /admin/auth/logout` (requires `Authorization: Bearer <token>`)
- `GET /store` / `PUT /store` (requires Bearer token)

Data is kept **in memory** only (restart clears users and presentations). Passwords are stored with **scrypt** (salt per user).

## Run

```bash
cd backend
npm install
npm start
```

Default port **5005**, matching `frontend/backend.config.json`. Override with `PORT=3000 npm start`.

Development with auto-restart (Node 18+):

```bash
npm run dev
```

## Run with frontend

Terminal 1:

```bash
cd backend && npm start
```

Terminal 2:

```bash
cd frontend && npm run dev
```

Open the Vite URL (usually `http://localhost:5173`).
