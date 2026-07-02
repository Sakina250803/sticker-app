import React, { useState, useRef, useCallback, useEffect } from "react";
import { API_BASE_URL } from "./config.js";

const PALETTES = [
  { name: "Snow", color: "#FBF8F2" },
  { name: "Sunset", color: "#FF5A1F" },
  { name: "Tape", color: "#FFD23F" },
  { name: "Ink", color: "#1A1A18" },
  { name: "Sky", color: "#4FA8E0" },
];

// Debounce helper: avoids firing a network request on every slider tick.
function useDebouncedValue(value, delayMs) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

export default function App() {
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [fileName, setFileName] = useState("");
  const [borderWidth, setBorderWidth] = useState(14);
  const [borderColor, setBorderColor] = useState("#FBF8F2");
  const [feather, setFeather] = useState(1);

  const [status, setStatus] = useState("idle"); // idle | uploading | processing | done | error
  const [errorMsg, setErrorMsg] = useState("");
  const [stickerUrl, setStickerUrl] = useState(null);
  const [stickers, setStickers] = useState([]);
  const [dragActive, setDragActive] = useState(false);

  const debouncedBorderWidth = useDebouncedValue(borderWidth, 350);
  const debouncedFeather = useDebouncedValue(feather, 350);

  const abortRef = useRef(null);

  const generateSticker = useCallback(async () => {
    if (!file) return;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("processing");
    setErrorMsg("");

    try {
      const form = new FormData();
      form.append("photo", file);
      form.append("borderWidth", String(debouncedBorderWidth));
      form.append("borderColor", borderColor);
      form.append("feather", String(debouncedFeather));

      const res = await fetch(`${API_BASE_URL}/api/sticker`, {
        method: "POST",
        body: form,
        signal: controller.signal,
      });

      if (!res.ok) {
        let detail = "Something went wrong generating your sticker.";
        try {
          const j = await res.json();
          detail = j.error || detail;
        } catch {
          // ignore parse failure, use default message
        }
        throw new Error(detail);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setStickerUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setStatus("done");
    } catch (err) {
      if (err.name === "AbortError") return;
      console.error(err);
      setErrorMsg(err.message || "Couldn't reach the sticker server.");
      setStatus("error");
    }
  }, [file, debouncedBorderWidth, borderColor, debouncedFeather]);

  useEffect(() => {
    if (file) generateSticker();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, debouncedBorderWidth, borderColor, debouncedFeather]);

  const handleFile = (f) => {
    if (!f || !f.type.startsWith("image/")) return;
    setFileName(f.name.replace(/\.[^.]+$/, ""));
    setFile(f);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  };

  const addToSheet = () => {
    if (!stickerUrl) return;
    const rotation = Math.round((Math.random() - 0.5) * 24);
    setStickers((s) => [...s, { url: stickerUrl, rotation, id: Date.now() }]);
  };

  const removeSticker = (id) => {
    setStickers((s) => s.filter((st) => st.id !== id));
  };

  const downloadSticker = () => {
    if (!stickerUrl) return;
    const a = document.createElement("a");
    a.href = stickerUrl;
    a.download = `${fileName || "sticker"}.png`;
    a.click();
  };

  const downloadSheet = () => {
    if (stickers.length === 0) return;
    const cols = 3;
    const cell = 280;
    const rows = Math.ceil(stickers.length / cols);
    const canvas = document.createElement("canvas");
    canvas.width = cols * cell;
    canvas.height = rows * cell;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FBF8F2";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    let loaded = 0;
    stickers.forEach((st, i) => {
      const img = new Image();
      img.onload = () => {
        const cx = (i % cols) * cell + cell / 2;
        const cy = Math.floor(i / cols) * cell + cell / 2;
        const scale = Math.min((cell - 40) / img.width, (cell - 40) / img.height);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((st.rotation * Math.PI) / 180);
        ctx.drawImage(img, (-img.width * scale) / 2, (-img.height * scale) / 2, img.width * scale, img.height * scale);
        ctx.restore();
        loaded++;
        if (loaded === stickers.length) {
          const a = document.createElement("a");
          a.href = canvas.toDataURL("image/png");
          a.download = "sticker-sheet.png";
          a.click();
        }
      };
      img.src = st.url;
    });
  };

  const hasImage = !!file;
  const isProcessing = status === "processing";

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#EFEAE0",
        backgroundImage: "radial-gradient(circle, #DCD6C7 1px, transparent 1px)",
        backgroundSize: "22px 22px",
        color: "#1A1A18",
      }}
    >
      {/* Header */}
      <div
        className="header-bar"
        style={{
          borderBottom: "3px solid #1A1A18",
          background: "#FBF8F2",
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 10,
          position: "sticky",
          top: 0,
          zIndex: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
          <span className="display" style={{ fontSize: "clamp(22px, 5vw, 30px)", letterSpacing: "-0.01em" }}>
            CUT&nbsp;LINE
          </span>
          <span
            className="mono"
            style={{
              fontSize: 10,
              background: "#1A1A18",
              color: "#FBF8F2",
              padding: "3px 8px",
              borderRadius: 3,
              whiteSpace: "nowrap",
            }}
          >
            STICKER BENCH
          </span>
        </div>
        <span className="mono" style={{ fontSize: 10, color: "#7A7464" }}>
          photo → AI cutout → die-cut sticker
        </span>
      </div>

      <div className="bench-layout">
        {/* Canvas area */}
        <div className="bench-canvas-area">
          <div
            className={`drop-zone ${dragActive || !hasImage ? "active" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={onDrop}
            onClick={() => !hasImage && fileInputRef.current?.click()}
            style={{
              minHeight: 320,
              background: "#FBF8F2",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: hasImage ? "default" : "pointer",
              position: "relative",
              padding: 20,
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: "none" }}
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            {!hasImage && (
              <div style={{ textAlign: "center" }}>
                <div className="display" style={{ fontSize: "clamp(18px, 5vw, 22px)", marginBottom: 8 }}>
                  DROP A PHOTO
                </div>
                <div className="mono" style={{ fontSize: 11, color: "#9A9484" }}>
                  or tap to browse — best with a plain background
                </div>
              </div>
            )}
            {hasImage && (
              <div
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "100%",
                  minHeight: 260,
                }}
              >
                {isProcessing && (
                  <div
                    className="mono"
                    style={{
                      position: "absolute",
                      top: 8,
                      left: 8,
                      fontSize: 10,
                      background: "#1A1A18",
                      color: "#FFD23F",
                      padding: "4px 9px",
                      zIndex: 2,
                    }}
                  >
                    CUTTING…
                  </div>
                )}
                {status === "error" && (
                  <div
                    className="mono"
                    style={{
                      textAlign: "center",
                      fontSize: 12,
                      color: "#B3261E",
                      maxWidth: 320,
                      lineHeight: 1.6,
                    }}
                  >
                    {errorMsg || "Something went wrong."}
                    <div style={{ marginTop: 10 }}>
                      <button className="craft-btn" onClick={generateSticker}>
                        ⟳ Try again
                      </button>
                    </div>
                  </div>
                )}
                {stickerUrl && status !== "error" && (
                  <img
                    src={stickerUrl}
                    alt="sticker preview"
                    className="sticker-wrap"
                    style={{
                      maxWidth: "100%",
                      maxHeight: 420,
                      opacity: isProcessing ? 0.5 : 1,
                      transition: "opacity 0.15s ease",
                    }}
                  />
                )}
              </div>
            )}
          </div>

          {hasImage && (
            <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
              <button className="craft-btn" onClick={() => fileInputRef.current?.click()}>
                ⟳ New photo
              </button>
              <button className="craft-btn primary" onClick={addToSheet} disabled={!stickerUrl || isProcessing}>
                + Add to sheet
              </button>
              <button className="craft-btn" onClick={downloadSticker} disabled={!stickerUrl || isProcessing}>
                ↓ Download sticker
              </button>
            </div>
          )}

          {/* Sticker sheet */}
          {stickers.length > 0 && (
            <div style={{ marginTop: 28 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 10,
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <span className="display" style={{ fontSize: 16 }}>
                  YOUR SHEET
                </span>
                <button className="craft-btn yellow" onClick={downloadSheet}>
                  ↓ Download sheet
                </button>
              </div>
              <div
                className="die-cut"
                style={{
                  background: "#FBF8F2",
                  padding: 16,
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 16,
                  minHeight: 120,
                }}
              >
                {stickers.map((st) => (
                  <div key={st.id} style={{ position: "relative", width: 84, height: 84 }}>
                    <img
                      src={st.url}
                      alt="sticker"
                      className="sticker-wrap"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                        transform: `rotate(${st.rotation}deg)`,
                      }}
                    />
                    <button
                      onClick={() => removeSticker(st.id)}
                      title="Remove"
                      style={{
                        position: "absolute",
                        top: -6,
                        right: -6,
                        width: 24,
                        height: 24,
                        borderRadius: "50%",
                        border: "2px solid #1A1A18",
                        background: "#FBF8F2",
                        fontSize: 12,
                        lineHeight: 1,
                        cursor: "pointer",
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Tool tray */}
        <div className="tool-tray" style={{ background: "#F3EFE5", padding: 20 }}>
          <div
            className="mono"
            style={{ fontSize: 11, fontWeight: 700, color: "#7A7464", marginBottom: 16, letterSpacing: "0.05em" }}
          >
            TOOL TRAY
          </div>

          <ToolSlider
            label="Border width"
            hint="thickness of the sticker outline"
            value={borderWidth}
            min={0}
            max={40}
            onChange={setBorderWidth}
            disabled={!hasImage}
          />
          <ToolSlider
            label="Edge feather"
            hint="softens the cut edge"
            value={feather}
            min={0}
            max={6}
            onChange={setFeather}
            disabled={!hasImage}
          />

          <div style={{ marginTop: 20, marginBottom: 26 }}>
            <div className="mono" style={{ fontSize: 11, fontWeight: 600, marginBottom: 8 }}>
              BORDER COLOR
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {PALETTES.map((p) => (
                <button
                  key={p.color}
                  onClick={() => setBorderColor(p.color)}
                  title={p.name}
                  disabled={!hasImage}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: "50%",
                    background: p.color,
                    border: borderColor === p.color ? "3px solid #FF5A1F" : "2px solid #1A1A18",
                    cursor: hasImage ? "pointer" : "default",
                    opacity: hasImage ? 1 : 0.4,
                  }}
                />
              ))}
            </div>
          </div>

          <div
            style={{
              borderTop: "2px dashed #B9B2A0",
              paddingTop: 16,
              fontSize: 12,
              lineHeight: 1.6,
              color: "#5C5848",
            }}
          >
            <div className="mono" style={{ fontWeight: 700, marginBottom: 6, fontSize: 11, color: "#1A1A18" }}>
              HOW IT WORKS
            </div>
            Your photo is sent to the sticker server, where an AI model cuts
            out the subject and adds a die-cut border. Works on any
            background — busy or plain.
          </div>
        </div>
      </div>
    </div>
  );
}

function ToolSlider({ label, hint, value, min, max, onChange, disabled }) {
  return (
    <div style={{ marginBottom: 22, opacity: disabled ? 0.4 : 1 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span className="mono" style={{ fontSize: 11, fontWeight: 600 }}>
          {label.toUpperCase()}
        </span>
        <span className="mono" style={{ fontSize: 11, color: "#FF5A1F" }}>
          {value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="mono" style={{ fontSize: 9.5, color: "#9A9484", marginTop: 3 }}>
        {hint}
      </div>
    </div>
  );
}
