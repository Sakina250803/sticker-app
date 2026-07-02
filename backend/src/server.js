const express = require("express");
const cors = require("cors");
const multer = require("multer");
const rateLimit = require("express-rate-limit");
const { removeBackground } = require("./cutout");
const { buildSticker } = require("./sticker");

const app = express();
const PORT = process.env.PORT || 3001;

// Allow the deployed frontend origin (set via env) plus localhost for dev.
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true); // curl / server-to-server
      if (allowedOrigins.length === 0) return callback(null, true); // open in dev
      if (allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error("Not allowed by CORS"));
    },
  })
);

app.use(express.json({ limit: "2mb" }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 }, // 12MB
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new Error("Only image uploads are allowed"));
    }
    cb(null, true);
  },
});

// basic abuse protection — generous enough for normal use
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, slow down a moment." },
});
app.use("/api/", limiter);

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "stickerbench-backend" });
});

// Step 1: cutout only (used for live preview while tuning, fast-ish)
app.post("/api/cutout", upload.single("photo"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No photo uploaded" });
    const pngBuffer = await removeBackground(req.file.buffer);
    res.set("Content-Type", "image/png");
    res.send(pngBuffer);
  } catch (err) {
    console.error("cutout error:", err);
    res.status(500).json({ error: "Background removal failed", detail: err.message });
  }
});

// Step 2: full sticker — cutout + border + shadow params
app.post("/api/sticker", upload.single("photo"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No photo uploaded" });

    const borderWidth = clampNumber(req.body.borderWidth, 0, 40, 14);
    const borderColor = sanitizeColor(req.body.borderColor) || "#FBF8F2";
    const feather = clampNumber(req.body.feather, 0, 8, 1);

    const cutoutPng = await removeBackground(req.file.buffer);
    const stickerPng = await buildSticker(cutoutPng, {
      borderWidth,
      borderColor,
      feather,
    });

    res.set("Content-Type", "image/png");
    res.send(stickerPng);
  } catch (err) {
    console.error("sticker error:", err);
    res.status(500).json({ error: "Sticker generation failed", detail: err.message });
  }
});

function clampNumber(val, min, max, fallback) {
  const n = Number(val);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeColor(val) {
  if (typeof val !== "string") return null;
  return /^#[0-9a-fA-F]{6}$/.test(val) ? val : null;
}

app.use((err, req, res, next) => {
  if (err) {
    console.error(err);
    return res.status(400).json({ error: err.message || "Bad request" });
  }
  next();
});

app.listen(PORT, () => {
  console.log(`StickerBench backend listening on port ${PORT}`);
});
