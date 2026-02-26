// =============================================
// 2FA Bypass Mastery Lab — Main Server
// ⚠️  INTENTIONALLY VULNERABLE — EDUCATIONAL USE ONLY
// =============================================

const express    = require('express');
const session    = require('express-session');
const bodyParser = require('body-parser');
const morgan     = require('morgan');
const path       = require('path');

const app = express();

// ── Verbose logging (intentional for analysis) ──────────────────────────────
app.use(morgan('combined'));
app.use((req, res, next) => {
  console.log(`[LAB] ${new Date().toISOString()} ${req.method} ${req.path}`);
  if (req.body && Object.keys(req.body).length)
    console.log('[LAB] Body:', JSON.stringify(req.body));
  if (req.headers['x-forwarded-for'])
    console.log('[LAB] X-Forwarded-For:', req.headers['x-forwarded-for']);
  next();
});

// ── View engine ──────────────────────────────────────────────────────────────
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ── Middleware ───────────────────────────────────────────────────────────────
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'static')));

// ⚠️  VULNERABLE: weak session config — no httpOnly enforcement per-level
app.use(session({
  secret: process.env.SESSION_SECRET || 'supersecretkey123',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false,          // ⚠️  No HTTPS enforcement
    httpOnly: false,        // ⚠️  Accessible via JS
    sameSite: 'lax'
    // ⚠️  No __Host- prefix, no SameSite=strict
  }
}));

// ── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/auth',    require('./routes/auth'));
app.use('/api/2fa',     require('./routes/twofa'));
app.use('/api/admin',   require('./routes/admin'));
app.use('/api/user',    require('./routes/user'));
app.use('/',            require('./routes/pages'));

// ── Global error handler ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  // ⚠️  VULNERABLE: stack trace leaked in response
  console.error('[ERROR]', err);
  res.status(500).json({ error: err.message, stack: err.stack });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n╔════════════════════════════════════════╗`);
  console.log(`║   2FA Bypass Mastery Lab — Running     ║`);
  console.log(`║   http://localhost:${PORT}                ║`);
  console.log(`║   ⚠️  INTENTIONALLY VULNERABLE          ║`);
  console.log(`╚════════════════════════════════════════╝\n`);
});

module.exports = app;
