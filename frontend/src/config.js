// Backend URL is read from Vite's env at build time. Set VITE_API_URL in
// your deployment platform (e.g. Vercel project settings) to your Render
// backend URL, e.g. https://stickerbench-backend.onrender.com
// Falls back to localhost for local development.
export const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";
