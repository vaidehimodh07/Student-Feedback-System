import axios from "axios";

// In dev, Vite proxies /api to localhost:5000 (see vite.config.js), so
// an empty base URL works. In production (e.g. Cloudflare Pages), set
// VITE_API_URL to your deployed backend's origin, e.g.
// https://api.yourdomain.com
const baseURL = import.meta.env.VITE_API_URL || "";

const api = axios.create({ baseURL });

export default api;
