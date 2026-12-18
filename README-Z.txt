BATCH Z: zaroori security (backup codes, webhook, Sentry, DB backup)
=====================================================================
Ye code sandbox mein chalaya nahi gaya (sirf syntax/type check hua).

1) Zip ko project ki ROOT mein extract karo (purani files overwrite hongi).
   prisma/schema.prisma poori file hai (BackupCode model add hua).

2) Sentry package (VERSION 10 hi lagana, 11 ka API alag hai):
      npm install @sentry/nextjs@10

3) Database:
      npx prisma generate
      npm run prisma:migrate -- --name add_backup_codes
   Neon (production) par:
      npx prisma migrate deploy

4) git add . / git commit / git pull origin main / git push origin main

5) Vercel env vars (Settings > Environment Variables), phir redeploy:
   - NEXT_PUBLIC_SENTRY_DSN   (sentry.io par free account > naya project, platform Next.js > DSN copy karo)
   - optional, error stack readable karne ke liye: SENTRY_AUTH_TOKEN, SENTRY_ORG, SENTRY_PROJECT
   - SAFEPAY_WEBHOOK_SECRET   (pehle se hona chahiye, warna webhook 401 deta hai)
   DSN na ho to Sentry bilkul band rehta hai, app normal chalti hai.

6) GitHub > repo > Settings > Secrets and variables > Actions:
   - DATABASE_URL_DIRECT  (Neon > Connect > pooling OFF, host mein "-pooler" na ho)
   - BACKUP_PASSPHRASE    (lamba random passphrase; kagaz/password manager mein likh lo)
   Poori detail: docs/BACKUP-RESTORE.md

TEST
----
Z1 Backup codes
  a) Admin > Security > Authenticator app: "Backup codes: none" dikhega (purana setup).
     "Generate codes" > apna 6-digit code > 10 codes dikhenge. Copy/Download karo,
     checkbox tick karke Done.
  b) Incognito mein login: password ke baad "Lost your phone? Use a backup code" dabao,
     ek code daalo > login ho jana chahiye. Wohi code dobara > "already-used" error.
     Security page par "9 left" dikhna chahiye aur ek notification aani chahiye.
  c) (optional) Test sub-agent ka authenticator on karo, admin > Security > "Team -
     authenticator app reset" > Reset 2FA (admin password maangega).

Z2 Webhook
  Test sub-agent ka userId lo, phir:
     SAFEPAY_WEBHOOK_SECRET=<secret> node scripts/test-safepay-webhook.mjs https://thegmtportal.com <userId>
  Expected: 401, 200, 200 aur wallet sirf EK baar PKR 500 barhe.
  (Ye asli wallet mein paise daalta hai, isliye sirf test account par.)

Z3 Sentry
     curl -H "Authorization: Bearer <CRON_SECRET>" https://thegmtportal.com/api/admin/sentry-test
  Response {"sent":true,"dsnConfigured":true} aaye, aur 1-2 minute mein Sentry ke Issues
  mein "Sentry test error" dikhe.

Z4 DB backup
  GitHub > Actions > "Database backup" > Run workflow. Green hona chahiye; run ki summary
  mein "Tables restored / Users" dikhega. Artifact (.gpg file) download ho sakti hai.
