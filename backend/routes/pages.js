// routes/pages.js — Serve HTML views
const express = require('express');
const router  = express.Router();

router.get('/',           (req, res) => res.render('index'));
router.get('/login',      (req, res) => res.render('login'));
router.get('/register',   (req, res) => res.render('register'));
router.get('/dashboard',  (req, res) => res.render('dashboard'));
router.get('/admin',      (req, res) => res.render('admin'));
router.get('/settings',   (req, res) => res.render('settings'));

// Level pages
for (let i = 1; i <= 16; i++) {
  router.get(`/level/${i}`, (req, res) => res.render('level', { level: i }));
}

// CSRF attacker page for Level 11
router.get('/attacker/csrf', (req, res) => res.render('attacker-csrf'));
// Clickjacking demo page for Level 12
router.get('/attacker/clickjack', (req, res) => res.render('attacker-clickjack'));

module.exports = router;
