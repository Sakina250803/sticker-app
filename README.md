# CutLine — Sticker Bench

Turn your photos into die-cut sticker cutouts. Upload a photo, an AI model
removes the background, and you get a sticker with a colored border you can
download individually or collect onto a sheet.

```
sticker-app/
├── backend/     Express API — AI background removal + sticker rendering
├── frontend/    React + Vite UI — mobile-responsive
├── render.yaml  One-click backend deploy config for Render
```

## How it works

1. You upload a photo from the frontend.
2. It's sent to the backend, which runs a local AI segmentation model
   (`@imgly/background-removal-node`) to cut out the subject — no external
   API key needed, the model ships with the package.
3. The backend grows the cutout's silhouette outward by your chosen border
   width and fills it with your chosen color, producing the classic sticker
   look.
4. The finished PNG comes back and renders in the browser. You can download
   it directly or add it to a sheet of stickers to download as one image.

## Running it yourself

Two ways to deploy, both free:

### 1. Backend → Render

See `backend/README.md` for full steps. Short version: push to GitHub,
connect the repo to Render as a Blueprint (it reads `render.yaml`), deploy.

### 2. Frontend → Vercel

See `frontend/README.md` for full steps. Short version: push to GitHub,
import to Vercel with root directory `frontend`, set `VITE_API_URL` to your
Render backend's URL, deploy.

### 3. Connect them

Once both are live, set the backend's `FRONTEND_ORIGIN` environment variable
to your Vercel URL and redeploy the backend, so it accepts requests from
your frontend (CORS).

## What was actually verified before shipping

Since this environment's sandbox can't run a real background-removal model
end-to-end through a public host, everything was tested as thoroughly as
possible locally instead:

- The AI cutout was run for real (not mocked) against test images, and its
  output alpha channel was checked pixel-by-pixel to confirm the background
  actually becomes transparent and the subject stays opaque.
- The sticker border logic was checked numerically — measuring the exact
  pixel radius of the rendered border against the requested border width
  across five different width/color/feather combinations — after finding
  and fixing three real bugs in that step (an image-processing library
  chaining quirk that silently produced wrong output in three different
  places in the pipeline).
- The full request path was tested as a real HTTP request (multipart file
  upload through Express + Multer + the actual route handler), not just as
  direct function calls.
- The frontend was built with Vite to confirm it compiles cleanly.

What could **not** be verified in this environment: the actual deployment
to Render/Vercel (no ability to create accounts or provision hosting), and
therefore real-world cold-start timing, CORS behavior against a live
frontend origin, and mobile device testing on physical hardware. The
deploy steps above are accurate to each platform's current process, but
you're the first to run this specific combination live — if something
doesn't work, the Render build logs / browser console are the first place
to look, and I'm happy to help debug from there.

## Known limitations

- Background removal quality depends on the AI model; busy or low-contrast
  backgrounds may need a color-based touch-up feature (not included) to get
  a perfectly clean edge.
- Render's free tier spins down when idle — the first sticker after a while
  will be slow while it spins back up.
- Max upload size is 12MB.
"# sticker-app" 
