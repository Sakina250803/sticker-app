# CutLine Sticker Bench — frontend

React + Vite frontend for the sticker generator. Mobile-responsive; talks to
the backend over HTTP.

## Local development

```bash
npm install
cp .env.example .env.local   # then edit VITE_API_URL if needed
npm run dev
```

Opens on `http://localhost:5173` and expects the backend at
`http://localhost:3001` by default.

## Deploying to Vercel

1. Push this repo to GitHub.
2. In Vercel, **Add New → Project**, import the repo, set **Root Directory**
   to `frontend`.
3. Framework preset: Vite (auto-detected via `vercel.json`).
4. Add an environment variable: `VITE_API_URL` = your deployed backend URL
   (e.g. `https://stickerbench-backend.onrender.com`) — no trailing slash.
5. Deploy.

After both are deployed, go back to the Render backend and set
`FRONTEND_ORIGIN` to your Vercel URL, then redeploy the backend so CORS
allows the frontend to call it.
