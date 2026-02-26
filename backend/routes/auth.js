// routes/auth.js — Register & Login
// ⚠️  INTENTIONALLY VULNERABLE

const express = require('express');
const bcrypt  = require('bcrypt');
const db      = require('../db/connection');
const router  = express.Router();

// ── POST /api/auth/register ──────────────────────────────────────────────────
router.post('/register', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: 'Email and password required' });

  try {
    const hash = await bcrypt.hash(password, 10);
    // ⚠️  VULNERABLE: no input sanitization / email validation
    const [result] = await db.execute(
      'INSERT INTO users (email, password, is_2fa_enabled) VALUES (?, ?, 0)',
      [email, hash]
    );
    res.json({ success: true, id: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Email already registered' });
    throw err;
  }
});

// ── POST /api/auth/login ─────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: 'Email and password required' });

  const [rows] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
  const user = rows[0];

  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const match = await bcrypt.compare(password, user.password);
  if (!match) return res.status(401).json({ error: 'Invalid credentials' });

  // Store partial session (pre-2FA)
  req.session.userId       = user.id;
  req.session.email        = user.email;
  req.session.isAdmin      = user.is_admin;
  req.session.preAuth      = true;   // logged in but 2FA not done
  req.session.twoFaPassed  = false;
  // ⚠️  LEVEL 8 vuln: 2fa_passed not bound to userId

  if (user.is_2fa_enabled) {
    return res.json({
      success: true,
      requires2FA: true,
      userId: user.id  // ⚠️  leaking userId
    });
  }

  req.session.twoFaPassed = true;
  res.json({ success: true, requires2FA: false });
});

// ── POST /api/auth/logout ────────────────────────────────────────────────────
router.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

module.exports = router;
