// routes/admin.js — Admin panel
// ⚠️  INTENTIONALLY VULNERABLE

const express = require('express');
const db      = require('../db/connection');
const router  = express.Router();

// ── Middleware: check admin ──────────────────────────────────────────────────
function requireAdmin(req, res, next) {
  if (!req.session.userId)        return res.status(401).json({ error: 'Login required' });
  if (!req.session.twoFaPassed)   return res.status(403).json({ error: '2FA required' });
  if (!req.session.isAdmin)       return res.status(403).json({ error: 'Admin access required' });
  next();
}

// ── GET /api/admin/panel ─────────────────────────────────────────────────────
router.get('/panel', requireAdmin, async (req, res) => {
  const [users] = await db.execute('SELECT id, email, is_admin, is_2fa_enabled FROM users');
  const [flags] = await db.execute('SELECT * FROM flags_captured ORDER BY captured_at DESC LIMIT 50');
  res.json({
    success: true,
    message: 'Welcome, Admin!',
    users,
    recentFlags: flags
  });
});

// ── GET /api/admin/flags ─────────────────────────────────────────────────────
router.get('/flags', requireAdmin, async (req, res) => {
  const [rows] = await db.execute('SELECT * FROM level_flags ORDER BY level');
  res.json({ success: true, allFlags: rows });
});

// ── POST /api/admin/reset-level — reset a level for testing ─────────────────
router.post('/reset-level', requireAdmin, async (req, res) => {
  const { level, email } = req.body;
  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  await db.execute('DELETE FROM otp_codes WHERE user_id = ? AND level = ?', [rows[0].id, level]);
  res.json({ success: true, message: `Level ${level} reset for ${email}` });
});

module.exports = router;
