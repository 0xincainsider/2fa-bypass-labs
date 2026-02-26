// routes/twofa.js — 2FA endpoints for all 16 levels
// ⚠️  INTENTIONALLY VULNERABLE — EDUCATIONAL USE ONLY

const express = require('express');
const db      = require('../db/connection');
const router  = express.Router();

// ── Helper: get flag from DB ──────────────────────────────────────────────────
async function getFlag(level) {
  const [rows] = await db.execute('SELECT flag FROM level_flags WHERE level = ?', [level]);
  return rows[0]?.flag || `FLAG{2FA_LEVEL_${level}}`;
}

// ── Helper: generate random 6-digit OTP ──────────────────────────────────────
function genOTP() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 1 — Response Manipulation
// ⚠️  Frontend trusts {"success": false/true} completely
// ─────────────────────────────────────────────────────────────────────────────
router.post('/level1/send', async (req, res) => {
  const { email } = req.body;
  const code = genOTP();
  console.log(`[LEVEL 1] OTP for ${email}: ${code}`);

  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });

  await db.execute('DELETE FROM otp_codes WHERE user_id = ? AND level = 1', [rows[0].id]);
  await db.execute('INSERT INTO otp_codes (user_id, code, level) VALUES (?, ?, ?)', [rows[0].id, code, 1]);

  // ⚠️  VULNERABLE: success=false but frontend gates on this value
  res.json({ success: false, message: 'OTP sent to email' });
});

router.post('/level1/verify', async (req, res) => {
  const { email, code } = req.body;
  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });

  const [otpRows] = await db.execute(
    'SELECT * FROM otp_codes WHERE user_id = ? AND level = 1 AND used = 0 ORDER BY id DESC LIMIT 1',
    [rows[0].id]
  );

  // ⚠️  VULNERABLE: always returns success:false regardless of OTP correctness
  // The CLIENT-SIDE code checks this value and redirects
  if (otpRows[0] && otpRows[0].code === code) {
    req.session.level1Passed = true;
    req.session.userId = rows[0].id;
  }
  const flag = await getFlag(1);
  res.json({ success: false, message: 'Verification complete', flag }); // success is always false!
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 2 — Direct Bypass (no 2FA server-side check)
// ⚠️  Dashboard only checks if session exists, not if 2FA passed
// ─────────────────────────────────────────────────────────────────────────────
router.post('/level2/send', async (req, res) => {
  const { email } = req.body;
  const code = genOTP();
  console.log(`[LEVEL 2] OTP for ${email}: ${code}`);
  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  await db.execute('DELETE FROM otp_codes WHERE user_id = ? AND level = 2', [rows[0].id]);
  await db.execute('INSERT INTO otp_codes (user_id, code, level) VALUES (?, ?, ?)', [rows[0].id, code, 2]);

  res.json({ success: true, message: 'OTP sent' });
});

router.post('/level2/verify', async (req, res) => {
  // Never actually called — but if you do verify, grant access
  req.session.level2Passed = true;
  res.json({ success: true });
});

// Level 2 dashboard — ⚠️  ONLY checks preAuth, not 2FA completion
router.get('/level2/dashboard', async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Login required' });
  // ⚠️  MISSING: no check for 2FA completion
  const flag = await getFlag(2);
  res.json({ success: true, flag, message: 'Welcome to Level 2 dashboard!' });
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 3 — OTP Leaked in HTTP Response
// ⚠️  Code is returned directly in the JSON response
// ─────────────────────────────────────────────────────────────────────────────
router.post('/level3/send', async (req, res) => {
  const { email } = req.body;
  const code = genOTP();
  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  await db.execute('DELETE FROM otp_codes WHERE user_id = ? AND level = 3', [rows[0].id]);
  await db.execute('INSERT INTO otp_codes (user_id, code, level) VALUES (?, ?, ?)', [rows[0].id, code, 3]);

  // ⚠️  VULNERABLE: OTP leaked in the response body!
  res.json({ success: true, email, code, message: 'OTP sent to email' });
});

router.post('/level3/verify', async (req, res) => {
  const { email, code } = req.body;
  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  const [otpRows] = await db.execute(
    'SELECT * FROM otp_codes WHERE user_id = ? AND level = 3 AND used = 0 ORDER BY id DESC LIMIT 1',
    [rows[0].id]
  );
  if (otpRows[0] && otpRows[0].code === code) {
    await db.execute('UPDATE otp_codes SET used = 1 WHERE id = ?', [otpRows[0].id]);
    req.session.level3Passed = true;
    const flag = await getFlag(3);
    return res.json({ success: true, flag });
  }
  res.json({ success: false, message: 'Invalid OTP' });
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 4 — OTP Logic in Client-Side JavaScript
// ⚠️  Hardcoded OTP in /static/otp-level4.js
// ─────────────────────────────────────────────────────────────────────────────
router.post('/level4/send', async (req, res) => {
  // ⚠️  OTP is hardcoded in client-side JS — server doesn't actually validate
  res.json({ success: true, message: 'OTP logic handled client-side' });
});

router.post('/level4/verify', async (req, res) => {
  // ⚠️  Server blindly trusts the client's validation result
  const { clientValidated } = req.body;
  if (clientValidated === true || clientValidated === 'true') {
    req.session.level4Passed = true;
    const flag = await getFlag(4);
    return res.json({ success: true, flag });
  }
  res.json({ success: false, message: 'Client validation failed' });
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 5 — OTP Reuse (not invalidated after use)
// ⚠️  used flag never set to 1
// ─────────────────────────────────────────────────────────────────────────────
router.post('/level5/send', async (req, res) => {
  const { email } = req.body;
  const code = genOTP();
  console.log(`[LEVEL 5] OTP for ${email}: ${code}`);
  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  await db.execute('DELETE FROM otp_codes WHERE user_id = ? AND level = 5', [rows[0].id]);
  await db.execute('INSERT INTO otp_codes (user_id, code, level) VALUES (?, ?, 5)', [rows[0].id, code, 5]);
  res.json({ success: true, message: 'OTP sent' });
});

router.post('/level5/verify', async (req, res) => {
  const { email, code } = req.body;
  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  const [otpRows] = await db.execute(
    'SELECT * FROM otp_codes WHERE user_id = ? AND level = 5 ORDER BY id DESC LIMIT 1',
    [rows[0].id]
  );
  if (otpRows[0] && otpRows[0].code === code) {
    // ⚠️  VULNERABLE: NOT marking OTP as used — can be reused indefinitely
    req.session.level5Passed = true;
    const flag = await getFlag(5);
    return res.json({ success: true, flag });
  }
  res.json({ success: false, message: 'Invalid OTP' });
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 6 — Brute Force (no rate limit)
// ⚠️  No attempt counter, no lockout, no delay
// ─────────────────────────────────────────────────────────────────────────────
router.post('/level6/send', async (req, res) => {
  const { email } = req.body;
  const code = genOTP();
  console.log(`[LEVEL 6] OTP for ${email}: ${code} — NO RATE LIMIT ON VERIFY!`);
  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  await db.execute('DELETE FROM otp_codes WHERE user_id = ? AND level = 6', [rows[0].id]);
  await db.execute('INSERT INTO otp_codes (user_id, code, level) VALUES (?, ?, 6)', [rows[0].id, code, 6]);
  res.json({ success: true, message: 'OTP sent' });
});

router.post('/level6/verify', async (req, res) => {
  // ⚠️  VULNERABLE: no rate limiting, no delay, no lockout
  const { email, code } = req.body;
  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  const [otpRows] = await db.execute(
    'SELECT * FROM otp_codes WHERE user_id = ? AND level = 6 AND used = 0 ORDER BY id DESC LIMIT 1',
    [rows[0].id]
  );
  if (otpRows[0] && otpRows[0].code === code) {
    await db.execute('UPDATE otp_codes SET used = 1 WHERE id = ?', [otpRows[0].id]);
    req.session.level6Passed = true;
    const flag = await getFlag(6);
    return res.json({ success: true, flag });
  }
  res.json({ success: false, message: 'Invalid OTP' });
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 7 — OTP Not Bound to User
// ⚠️  ANY valid OTP for ANY user is accepted
// ─────────────────────────────────────────────────────────────────────────────
router.post('/level7/send', async (req, res) => {
  const { email } = req.body;
  const code = genOTP();
  console.log(`[LEVEL 7] OTP for ${email}: ${code}`);
  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  await db.execute('DELETE FROM otp_codes WHERE user_id = ? AND level = 7', [rows[0].id]);
  await db.execute('INSERT INTO otp_codes (user_id, code, level) VALUES (?, ?, 7)', [rows[0].id, code, 7]);
  res.json({ success: true, message: 'OTP sent' });
});

router.post('/level7/verify', async (req, res) => {
  const { email, code } = req.body;
  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });

  // ⚠️  VULNERABLE: searches ANY active OTP — not just the target user's
  const [otpRows] = await db.execute(
    'SELECT * FROM otp_codes WHERE code = ? AND level = 7 AND used = 0 LIMIT 1',
    [code]
  );
  if (otpRows[0]) {
    await db.execute('UPDATE otp_codes SET used = 1 WHERE id = ?', [otpRows[0].id]);
    req.session.level7Passed = true;
    const flag = await getFlag(7);
    return res.json({ success: true, flag });
  }
  res.json({ success: false, message: 'Invalid OTP' });
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 8 — Session 2FA Flag Not Bound to User
// ⚠️  req.session.twoFaPassed shared across session without userId check
// ─────────────────────────────────────────────────────────────────────────────
router.post('/level8/verify', async (req, res) => {
  const { code } = req.body;

  // Attacker already has twoFaPassed=true in their session from another account
  // ⚠️  VULNERABLE: checking session flag but not verifying it matches THIS user
  if (req.session.twoFaPassed === true) {
    const flag = await getFlag(8);
    return res.json({ success: true, flag, message: 'Session 2FA accepted' });
  }

  // Normal OTP check path (omitted for brevity — real check would be here)
  res.json({ success: false, message: 'OTP invalid or session not authenticated' });
});

// Helper: set twoFaPassed (for legitimate level8 login flow)
router.post('/level8/login', async (req, res) => {
  const { email, password } = req.body;
  const bcrypt = require('bcrypt');
  const [rows] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(401).json({ error: 'Invalid' });
  const match = await bcrypt.compare(password, rows[0].password);
  if (!match) return res.status(401).json({ error: 'Invalid' });
  req.session.userId = rows[0].id;
  req.session.preAuth = true;
  // ⚠️  twoFaPassed is session-wide, not tied to userId
  res.json({ success: true, requires2FA: rows[0].is_2fa_enabled });
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 9 — Null / Empty Value Bypass
// ⚠️  Weak conditional: if(code) — passes for truthy non-zero values,
//     but also '000000', 'null', 0 behave unexpectedly
// ─────────────────────────────────────────────────────────────────────────────
router.post('/level9/send', async (req, res) => {
  const { email } = req.body;
  const code = genOTP();
  console.log(`[LEVEL 9] OTP for ${email}: ${code}`);
  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  await db.execute('DELETE FROM otp_codes WHERE user_id = ? AND level = 9', [rows[0].id]);
  await db.execute('INSERT INTO otp_codes (user_id, code, level) VALUES (?, ?, 9)', [rows[0].id, code, 9]);
  res.json({ success: true, message: 'OTP sent' });
});

router.post('/level9/verify', async (req, res) => {
  const { email, code } = req.body;

  // ⚠️  VULNERABLE: truthy check instead of strict comparison
  // Sending code=000000 as string won't bypass, but:
  // code=undefined or omitting code entirely → if(code) = false
  // BUT: sending code=1 or any truthy value bypasses db check
  if (code) {
    // ⚠️  VULNERABLE: access granted just because code is truthy!
    req.session.level9Passed = true;
    const flag = await getFlag(9);
    return res.json({ success: true, flag });
  }

  res.json({ success: false, message: 'No code provided' });
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 10 — X-Forwarded-For IP Bypass
// ⚠️  Trusts X-Forwarded-For header for "internal" IP check
// ─────────────────────────────────────────────────────────────────────────────
router.post('/level10/verify', async (req, res) => {
  const xff = req.headers['x-forwarded-for'];
  const ip  = req.connection?.remoteAddress;

  console.log(`[LEVEL 10] XFF=${xff} IP=${ip}`);

  // ⚠️  VULNERABLE: client-controlled header trusted for bypass decision
  if (xff === '127.0.0.1' || xff === '::1' || xff === 'localhost') {
    req.session.level10Passed = true;
    const flag = await getFlag(10);
    return res.json({ success: true, flag, bypass: 'internal_ip' });
  }

  res.json({ success: false, message: 'OTP required or internal IP needed' });
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 11 — CSRF: Disable 2FA without CSRF token
// ⚠️  No CSRF protection on this state-changing endpoint
// ─────────────────────────────────────────────────────────────────────────────
router.post('/disable', async (req, res) => {
  // ⚠️  VULNERABLE: no CSRF token required, no Referer check
  // Any cross-site POST will succeed if the victim has a valid session
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  await db.execute('UPDATE users SET is_2fa_enabled = 0 WHERE id = ?', [userId]);
  req.session.level11Csrf = true;
  const flag = await getFlag(11);
  res.json({ success: true, flag, message: '2FA disabled (no CSRF check!)' });
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 12 — Clickjacking: no X-Frame-Options
// ⚠️  Response headers don't include X-Frame-Options or CSP frame-ancestors
// ─────────────────────────────────────────────────────────────────────────────
router.get('/level12/page', async (req, res) => {
  // ⚠️  VULNERABLE: no X-Frame-Options, page can be embedded in iframe
  // Note: no res.setHeader('X-Frame-Options', 'DENY')
  res.json({
    message: 'This page has no X-Frame-Options. Embed in iframe to clickjack.',
    hint: 'POST to /api/2fa/disable while user is tricked into clicking'
  });
});

router.post('/level12/disable-via-iframe', async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  await db.execute('UPDATE users SET is_2fa_enabled = 0 WHERE id = ?', [userId]);
  const flag = await getFlag(12);
  res.json({ success: true, flag });
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 13 — Password Change Silently Disables 2FA
// ⚠️  Side-effect: is_2fa_enabled set to false on password change
// ─────────────────────────────────────────────────────────────────────────────
router.post('/level13/password-change', async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const { newPassword } = req.body;
  if (!newPassword) return res.status(400).json({ error: 'New password required' });

  const bcrypt = require('bcrypt');
  const hash = await bcrypt.hash(newPassword, 10);

  // ⚠️  VULNERABLE: silently disables 2FA as a side effect of password change
  await db.execute(
    'UPDATE users SET password = ?, is_2fa_enabled = 0, otp_secret = NULL WHERE id = ?',
    [hash, userId]
  );

  const flag = await getFlag(13);
  res.json({
    success: true,
    flag,
    warning: '2FA was silently disabled by this operation!'
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 14 — Sessions Not Invalidated When 2FA Enabled
// ⚠️  Enabling 2FA does not revoke existing sessions
// ─────────────────────────────────────────────────────────────────────────────
router.post('/level14/enable-2fa', async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  // ⚠️  VULNERABLE: enables 2FA but does NOT invalidate existing sessions
  // An attacker with an old session cookie can still access the account
  await db.execute('UPDATE users SET is_2fa_enabled = 1 WHERE id = ?', [userId]);
  res.json({ success: true, message: '2FA enabled (but old sessions still valid!)' });
});

router.get('/level14/dashboard', async (req, res) => {
  // ⚠️  Old session still works — 2FA "enabled" has no effect on active sessions
  if (!req.session.userId) return res.status(401).json({ error: 'Login required' });
  const flag = await getFlag(14);
  res.json({ success: true, flag, session: req.session });
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 15 — Backup Codes: No Rate Limit, Never Invalidated
// ⚠️  Backup codes can be brute-forced and reused
// ─────────────────────────────────────────────────────────────────────────────
router.post('/level15/backup', async (req, res) => {
  const { email, backupCode } = req.body;
  if (!email || !backupCode) return res.status(400).json({ error: 'Email and backup code required' });

  const [rows] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
  const user = rows[0];
  if (!user) return res.status(404).json({ error: 'User not found' });

  let codes = [];
  try { codes = JSON.parse(user.backup_codes || '[]'); } catch(e) { codes = []; }

  // ⚠️  VULNERABLE:
  // 1. No rate limiting — try all codes freely
  // 2. Codes are never removed after use
  // 3. Codes are predictable (sequential)
  if (codes.includes(backupCode)) {
    // ⚠️  NOT removing used code: codes.splice(codes.indexOf(backupCode), 1)
    req.session.level15Passed = true;
    const flag = await getFlag(15);
    return res.json({ success: true, flag });
  }

  res.json({ success: false, message: 'Invalid backup code' });
});

// ─────────────────────────────────────────────────────────────────────────────
// LEVEL 16 — HTTP Method Bypass (GET bypasses POST validation)
// ⚠️  2FA only validated on POST — GET skips it entirely
// ─────────────────────────────────────────────────────────────────────────────

// ⚠️  VULNERABLE: GET handler grants access with ANY code (or no code)
router.get('/level16/verify', async (req, res) => {
  const code = req.query.code;
  console.log(`[LEVEL 16] GET request with code: ${code} — BYPASSED!`);
  // ⚠️  No actual validation on GET!
  req.session.level16Passed = true;
  req.session.twoFaPassed   = true;
  const flag = await getFlag(16);
  res.json({ success: true, flag, method: 'GET', bypass: true });
});

// POST handler — performs real validation
router.post('/level16/verify', async (req, res) => {
  const { email, code } = req.body;
  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  const [otpRows] = await db.execute(
    'SELECT * FROM otp_codes WHERE user_id = ? AND level = 16 AND used = 0 ORDER BY id DESC LIMIT 1',
    [rows[0].id]
  );
  if (otpRows[0] && otpRows[0].code === code) {
    await db.execute('UPDATE otp_codes SET used = 1 WHERE id = ?', [otpRows[0].id]);
    req.session.level16Passed = true;
    req.session.twoFaPassed   = true;
    const flag = await getFlag(16);
    return res.json({ success: true, flag });
  }
  res.json({ success: false, message: 'Invalid OTP' });
});

// Level 16 send
router.post('/level16/send', async (req, res) => {
  const { email } = req.body;
  const code = genOTP();
  console.log(`[LEVEL 16] OTP for ${email}: ${code}`);
  const [rows] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  await db.execute('DELETE FROM otp_codes WHERE user_id = ? AND level = 16', [rows[0].id]);
  await db.execute('INSERT INTO otp_codes (user_id, code, level) VALUES (?, ?, 16)', [rows[0].id, code, 16]);
  res.json({ success: true, message: 'OTP sent (but try GET /level16/verify?code=anything)' });
});

module.exports = router;
