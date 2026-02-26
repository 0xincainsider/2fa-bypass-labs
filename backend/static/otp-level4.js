// ⚠️  VULNERABLE: Level 4 — OTP hardcoded in client-side JavaScript
// This file is publicly accessible at /otp-level4.js
// Students should open DevTools or view page source to find this

// Hardcoded OTP for Level 4
const LEVEL4_SECRET_OTP = "736291";

function checkOTP(input) {
  // ⚠️  VULNERABLE: client-side validation only
  return input === LEVEL4_SECRET_OTP;
}

function submitLevel4OTP() {
  const inputCode = document.getElementById('otp-input')?.value;
  
  if (checkOTP(inputCode)) {
    // ⚠️  Tells server "clientValidated: true" — server blindly trusts this
    fetch('/api/2fa/level4/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientValidated: true })
    })
    .then(r => r.json())
    .then(data => {
      if (data.flag) {
        document.getElementById('flag-output').textContent = data.flag;
      }
    });
  } else {
    alert('Wrong OTP — but hint: check the source code of this file!');
  }
}

// ⚠️  Attacker can also call directly from console:
// fetch('/api/2fa/level4/verify', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({clientValidated:true})})
