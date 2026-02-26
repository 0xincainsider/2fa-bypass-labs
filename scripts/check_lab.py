#!/usr/bin/env python3
"""
Lab Health Check — Verifies all 16 levels are accessible
Usage: python3 check_lab.py
"""
import requests
import sys

BASE = "http://localhost:3000"

def check():
    print("=" * 50)
    print("2FA Bypass Mastery Lab — Health Check")
    print("=" * 50)

    # Check homepage
    try:
        r = requests.get(BASE, timeout=5)
        print(f"[{'✓' if r.status_code == 200 else '✗'}] Home page: {r.status_code}")
    except Exception as e:
        print(f"[✗] Lab not reachable: {e}")
        sys.exit(1)

    # Check all level pages
    for i in range(1, 17):
        try:
            r = requests.get(f"{BASE}/level/{i}", timeout=5)
            ok = r.status_code == 200
            print(f"[{'✓' if ok else '✗'}] Level {i:2d}: {r.status_code}")
        except Exception as e:
            print(f"[✗] Level {i}: {e}")

    # Test login
    s = requests.Session()
    r = s.post(f"{BASE}/api/auth/login",
               json={"email": "user@lab.com", "password": "password"})
    data = r.json()
    print(f"\n[{'✓' if data.get('success') else '✗'}] Login API: {data}")

    print("\n" + "=" * 50)
    print("Lab is ready! Open http://localhost:3000")
    print("=" * 50)

if __name__ == "__main__":
    check()
