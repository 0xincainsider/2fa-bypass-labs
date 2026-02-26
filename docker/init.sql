-- =============================================
-- 2FA Bypass Mastery Lab — Database Init
-- =============================================

CREATE DATABASE IF NOT EXISTS lab2fa;
USE lab2fa;

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  otp_secret VARCHAR(64) DEFAULT NULL,
  is_2fa_enabled TINYINT(1) DEFAULT 0,
  is_admin TINYINT(1) DEFAULT 0,
  backup_codes TEXT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- OTP codes table (used by levels that generate temporary codes)
CREATE TABLE IF NOT EXISTS otp_codes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  code VARCHAR(10) NOT NULL,
  level INT NOT NULL,
  used TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Sessions / flags captured
CREATE TABLE IF NOT EXISTS flags_captured (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  level INT NOT NULL,
  flag VARCHAR(100) NOT NULL,
  captured_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- SEED DATA
-- =============================================

-- password = 'password123' (bcrypt)
INSERT INTO users (email, password, otp_secret, is_2fa_enabled, is_admin, backup_codes) VALUES
('user@lab.com',    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'JBSWY3DPEHPK3PXP', 1, 0, '["BKUP-001","BKUP-002","BKUP-003"]'),
('admin@lab.com',   '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'JBSWY3DPEHPK3PXP', 1, 1, '["ADMIN-001","ADMIN-002"]'),
('victim@lab.com',  '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'ABCDEFGHIJKLMNOP', 1, 0, '["VICT-001","VICT-002"]'),
('attacker@lab.com','$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'ZYXWVUTSRQPONMLK', 1, 0, '["ATCK-001","ATCK-002"]');

-- Flags table
CREATE TABLE IF NOT EXISTS level_flags (
  level INT PRIMARY KEY,
  flag VARCHAR(100) NOT NULL,
  description VARCHAR(255)
);

INSERT INTO level_flags (level, flag, description) VALUES
(1,  'FLAG{2FA_LEVEL_1_RESPONSE_MANIPULATION}',  'Response manipulation bypass'),
(2,  'FLAG{2FA_LEVEL_2_DIRECT_BYPASS}',           'Direct endpoint access'),
(3,  'FLAG{2FA_LEVEL_3_OTP_IN_RESPONSE}',         'OTP leaked in HTTP response'),
(4,  'FLAG{2FA_LEVEL_4_CLIENT_SIDE_OTP}',         'OTP logic in JavaScript'),
(5,  'FLAG{2FA_LEVEL_5_OTP_REUSE}',               'OTP reuse after expiry'),
(6,  'FLAG{2FA_LEVEL_6_BRUTE_FORCE}',             'No rate limiting on OTP'),
(7,  'FLAG{2FA_LEVEL_7_OTP_NOT_BOUND}',           'OTP not bound to user'),
(8,  'FLAG{2FA_LEVEL_8_SESSION_SHARING}',         'Session 2FA flag reuse'),
(9,  'FLAG{2FA_LEVEL_9_NULL_BYPASS}',             'Null/empty value bypass'),
(10, 'FLAG{2FA_LEVEL_10_IP_HEADER_BYPASS}',       'X-Forwarded-For bypass'),
(11, 'FLAG{2FA_LEVEL_11_CSRF_DISABLE}',           'CSRF to disable 2FA'),
(12, 'FLAG{2FA_LEVEL_12_CLICKJACKING}',           'Clickjacking iframe attack'),
(13, 'FLAG{2FA_LEVEL_13_PASSWORD_DISABLES_2FA}',  'Password change disables 2FA'),
(14, 'FLAG{2FA_LEVEL_14_SESSION_NOT_INVALIDATED}','Session not invalidated on 2FA enable'),
(15, 'FLAG{2FA_LEVEL_15_BACKUP_CODES_NO_LIMIT}',  'Backup codes brute force'),
(16, 'FLAG{2FA_LEVEL_16_HTTP_METHOD_BYPASS}',     'HTTP method bypass GET vs POST');
