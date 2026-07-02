# CutLine Sticker Bench — backend

Express API that takes an uploaded photo, removes the background using a
local AI segmentation model (`@imgly/background-removal-node`, no API key
needed), and adds a die-cut sticker border.

## Endpoints

- `GET /api/health` — health check
- `POST /api/cutout` — multipart `photo` field → returns transparent PNG cutout
- `POST /api/sticker` — multipart `photo` + `borderWidth` + `borderColor` (hex) + `feather` → returns the finished sticker PNG

## Local development

```bash
npm install
npm start
```

Server listens on `PORT` (default `3001`).

## Deploying to Render (free tier)

1. Push this repo to GitHub.
2. In Render, choose **New → Blueprint** and point it at the repo — it will
   read `render.yaml` at the repo root and configure the service
   automatically (root dir `backend`, build `npm install`, start `npm start`).
   Or configure manually: New → Web Service → root directory `backend`,
   build command `npm install`, start command `npm start`.
3. Set the environment variable `FRONTEND_ORIGIN` to your deployed frontend's
   URL (e.g. `https://your-app.vercel.app`) once you have it, so CORS allows
   requests from it. Comma-separate multiple origins if needed.
4. Deploy. First build takes a few minutes (installs ~300MB of dependencies,
   including the bundled AI model weights).

### Things to know before you deploy

- **Package size**: `node_modules` is roughly 300MB, mostly the bundled
  segmentation model and its ONNX runtime. This is normal for this library
  and is already accounted for in the free-tier disk limit, but it does make
  installs slower than a typical Node app.
- **Cold starts**: Render's free tier spins services down after inactivity.
  The first request after a spin-down will be slow (10–30+ seconds) while
  the process restarts and the model loads into memory. Subsequent requests
  are fast (well under a second for the sticker-border step; a few seconds
  for background removal depending on image size).
- **Memory**: the free tier gives 512MB RAM. This has been tested to work
  for typical photo sizes, but very large uploads could push close to that
  limit. The server caps uploads at 12MB as a safeguard.
- If you outgrow the free tier, Render's cheapest paid tier removes the
  spin-down cold start and gives more headroom.

## Environment variables

| Name             | Purpose                                              | Required |
|------------------|-------------------------------------------------------|----------|
| `PORT`           | Port to listen on                                     | No (Render sets this) |
| `FRONTEND_ORIGIN`| Comma-separated allowed CORS origins                   | Recommended in production |
