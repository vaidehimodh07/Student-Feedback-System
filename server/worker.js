/**
 * Cloudflare Workers entry point for the Student Feedback System API
 *
 * Fully Workers-native: uses Hono for routing (no Express, no Node http server).
 * Controllers are untouched — they use req.body/req.params/req.query and
 * res.status(n).json(x), so a thin adapter (utils/honoAdapter.js) wraps each
 * controller so it can be called from a Hono route handler.
 *
 * DB access goes through config/supabase.js -> config/neonHttp.js, which talks
 * to Neon over HTTP (fetch), not TCP — this is what makes it Workers-compatible.
 * Email goes through utils/mailService.js -> worker-mailer, which speaks
 * real SMTP to Gmail over Workers' native TCP socket API (cloudflare:sockets).
 */

import { Hono } from 'hono';
import { cors } from 'hono/cors';

import studentRoutes from './routes/studentRoutes.js';
import facultyRoutes from './routes/facultyRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import quizRoutes from './routes/quizRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import academicYearRoutes from './routes/academicYearRoutes.js';

const app = new Hono();

// Copy Cloudflare's env bindings (secrets + vars set in dashboard / .dev.vars)
// into process.env so existing controllers/config files (written for Node)
// keep working unchanged.
app.use('*', async (c, next) => {
  Object.assign(process.env, c.env);
  await next();
});

// CORS — add your real frontend domain(s) here once deployed
app.use('*', cors({
  origin: [
    'https://yourdomain.com',
    'http://localhost:3000',
    'http://localhost:5173',
  ],
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

// Health check
app.get('/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }));

// Mount routes (each of these is a Hono sub-app — see routes/*.js)
app.route('/api/students', studentRoutes);
app.route('/api/faculty', facultyRoutes);
app.route('/api/feedback', feedbackRoutes);
app.route('/api/quiz', quizRoutes);
app.route('/api/notifications', notificationRoutes);
app.route('/api/academic-years', academicYearRoutes);

// 404
app.notFound((c) => c.json({ error: 'Not found' }, 404));

// Error handler
app.onError((err, c) => {
  console.error('Error:', err.message);
  return c.json({ error: err.message || 'Internal server error' }, 500);
});

export default app;
