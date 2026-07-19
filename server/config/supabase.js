/**
 * Database client for the app.
 *
 * Always uses Neon's HTTP API (fetch-based), never raw TCP (`pg`).
 * This is what makes it work identically in Cloudflare Workers (no TCP
 * sockets available) and in local `wrangler dev` — same code path both places.
 *
 * All controllers use the same .from().select().eq() style API regardless
 * of environment.
 */
import NeonHttpClient from './neonHttp.js';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not set. Add it to .dev.vars locally, or as a Worker secret in production.');
}

const supabase = new NeonHttpClient(connectionString);

export default supabase;
