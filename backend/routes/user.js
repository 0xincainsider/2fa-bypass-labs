// routes/user.js — User dashboard and settings
// ⚠️  INTENTIONALLY VULNERABLE

const express = require('express');
const db      = require('../db/connection');
const router  = express.Router();

// ── GET /api/user/dashboard ──────────────────────────────────────────────────
router.get('/dashboard', async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Login required' });

  const [rows] = await db.execute(
    'SELECT id, email, is_admin, is_2fa_enabled FROM users WHERE id = ?',
    [req.session.userId]
  );
  const user = rows[0];
  if (!user) return res.status(404).json({ error: 'User not found' });

  // ── Level 1 flag: frontend reads this after response manipulation ──────────
  // Level 2 flag: reachable without twoFaPassed check
  let level1Flag = null;
  if (req.session.level1Passed || req.session.twoFaPassed) {
    const [f] = await db.execute('SELECT flag FROM level_flags WHERE level = 1');
    level1Flag = f[0]?.flag;
  }

  res.json({
    success: true,
    user,
    level1Flag,
    sessionInfo: {
      userId:      req.session.userId,
      twoFaPassed: req.session.twoFaPassed,
      isAdmin:     req.session.isAdmin
    }
  });
});

// ── GET /api/user/profile ────────────────────────────────────────────────────
router.get('/profile', async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Login required' });
  const [rows] = await db.execute(
    // ⚠️  VULNERABLE: backup_codes returned in profile — sensitive data exposure
    'SELECT id, email, is_admin, is_2fa_enabled, backup_codes FROM users WHERE id = ?',
    [req.session.userId]
  );
  res.json({ success: true, user: rows[0] });
});

// ── POST /api/user/settings/email ────────────────────────────────────────────
router.post('/settings/email', async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Login required' });
  const { newEmail } = req.body;
  if (!newEmail) return res.status(400).json({ error: 'New email required' });
  // ⚠️  No re-authentication / 2FA check before email change
  await db.execute('UPDATE users SET email = ? WHERE id = ?', [newEmail, req.session.userId]);
  req.session.email = newEmail;
  res.json({ success: true, message: 'Email updated' });
});

module.exports = router;
