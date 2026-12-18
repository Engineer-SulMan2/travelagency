# Security checklist (GMT Portal)

## 1. Secrets (Vercel → Settings → Environment Variables)
| Variable | Purpose |
|---|---|
| `AUTH_SECRET` | Signs sessions, login tickets, portal PIN cookies. Long random string. **Changing it signs everyone out.** |
| `CRON_SECRET` | Protects `/api/cron/*` and `/api/admin/encrypt-existing`. |
| `DATA_ENCRYPTION_KEY` | AES-256 key for passport numbers. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` — **keep an offline backup, lose it = lose the encrypted data.** |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | OTP, password-reset and new-login emails. |
| `ALLOW_ONSCREEN_OTP` | Temporary escape hatch only. Remove once email works. |
| `DISABLE_IP_ALLOWLIST` | Emergency switch if the admin IP allowlist locks you out. Remove afterwards. |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | WhatsApp automation. |

Rules
- Never paste secrets into chat, GitHub issues, screenshots or git. `.env*` stays in `.gitignore`.
- If a secret leaks: rotate it immediately (new value in Vercel → redeploy).
- Give each person their own account; never share an admin login.

## 2. Backups (Neon)
1. Neon console → your project → **Backup & Restore**: confirm point-in-time restore window (free plan is short, ~6 hours; paid plans keep up to 7-30 days).
2. Once a month do a **restore test**: create a branch from a past point in time, check data is there, delete the branch.
3. Before risky migrations: Neon → *Branches → Create branch* (instant copy) as a safety net.
4. Keep an occasional offline export: the Accounts Export (Excel) each month covers the money side.

## 3. Dependencies
- `.github/dependabot.yml` opens weekly update PRs.
- `.github/workflows/security.yml` runs `npm audit` on every push and weekly. A red X on GitHub = look at it.
- Locally: `npm audit --omit=dev` and `npm outdated`.

## 4. Routine
- Weekly: look at Admin → Security (failed logins, active sessions) and Activity Log.
- When staff leave: suspend the account, then Security → *Sign out everywhere*, and remove them from the admin IP allowlist if relevant.
- Quarterly: review who has Agency Admin; rotate `CRON_SECRET`.
