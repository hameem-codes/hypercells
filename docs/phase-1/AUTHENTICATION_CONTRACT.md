# Hypercells — Authentication Contract (Phase 1.2)

**Scope:** Local demonstration authentication using server-side persistent sessions and `HttpOnly` cookies. Not intended as production identity infrastructure.

---

## 1. Password Hashing (`backend/app/core/security.py`)

- Algorithm: Python standard-library `hashlib.scrypt`
- Parameters: `n=16384`, `r=8`, `p=1`, `dklen=32`, random `16`-byte salt per password (`secrets.token_bytes(16)`).
- Stored format: `scrypt$16384$8$1$<salt_hex>$<hash_hex>`
- Verification: `hmac.compare_digest` constant-time comparison.
- Plaintext passwords are never stored, logged, or returned in API responses.

---

## 2. Persistent Sessions (`user_sessions` table)

- Raw token: `secrets.token_urlsafe(32)` (256 bits of entropy).
- Stored value: SHA-256 hex digest (`token_digest`, `UNIQUE`). Raw session tokens are **never** stored in the database and **never** returned in JSON bodies.
- Expiration: Configurable via `SESSION_LIFETIME_HOURS` (default `24` hours, UTC).
- Revocation: `POST /api/v1/auth/logout` sets `revoked_at` (UTC) and clears the browser cookie. Replaying a revoked token returns `401 Unauthorized`.
- Disabled users (`is_active = false`) cannot authenticate or resolve existing sessions.

---

## 3. Session Cookie Configuration

| Attribute | Default | Config Variable |
| --- | --- | --- |
| Name | `hc_session` | `SESSION_COOKIE_NAME` |
| `HttpOnly` | `true` | Always enabled |
| `SameSite` | `lax` | `SESSION_COOKIE_SAMESITE` (`lax` or `strict`) |
| `Path` | `/` | Fixed |
| `Secure` | `false` (local HTTP dev only) | `SESSION_COOKIE_SECURE` |
| `Max-Age` | `86400` (`24h`) | Derived from `SESSION_LIFETIME_HOURS` |

---

## 4. CSRF & Origin Protection (`backend/app/api/deps.py`)

All state-changing auth routes (`POST /api/v1/auth/login`, `POST /api/v1/auth/logout`) enforce `verify_same_origin`:
- If `Origin` is present, it must match `ALLOWED_ORIGINS` or the request's own origin; otherwise `403 Forbidden`.
- Else if `Referer` is present, its origin must match; otherwise `403 Forbidden`.
- Requests sending neither `Origin` nor `Referer` (non-browser CLI/test clients) are permitted for local development/testing.

---

## 5. Login Rate Limiting

`LoginAttemptLimiter` applies an in-memory sliding-window limit (`10` failed attempts per `60` seconds per `(client_ip, normalized_email)`), returning `429 Too Many Requests`.

**Known limitation:** Resets on process restart and does not coordinate across multiple worker processes.

---

## 6. Demo Initialization (`backend/app/services/demo_init.py`)

Runs automatically on startup **only when `DEMO_MODE=true` AND `APP_ENV != production`**.
Idempotently creates:
- 1 Company: `ABC Enterprises`
- 1 User: `Syed Mateen` (`demo@hypercells.app`, role `administrator`)
- 1 WorkspaceSettings: `Asia/Kolkata`, `INR`, `DD/MM/YYYY`

Repeated startups never duplicate records, overwrite preferences, overwrite password hashes, or delete financial data. No fictional financial records are seeded.

---

## 7. Frontend Session & Route Protection

- `src/lib/auth/AuthContext.tsx` calls `GET /api/v1/auth/me` on startup with `credentials: 'include'`.
- `401` is treated as `unauthenticated` and redirects `/workspace/*` to `/sign-in` (via `history.replaceState`).
- Network errors (`status === 0`) are surfaced as a distinct **Backend unavailable** state (never silently converted to empty data or auto-login).
- Raw session tokens are never stored in `localStorage` or `sessionStorage`.
- Logout revokes the server-side session, clears React auth state, and redirects to `/sign-in`.
