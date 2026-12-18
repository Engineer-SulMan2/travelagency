S4 BATCH - STEP BY STEP

1) Is zip ko project ke ROOT folder (jahan package.json hai) mein extract karo.
   "Replace files?" aaye to Yes. Folder structure pehle se sahi hai, files khud
   apni jagah par chali jayengi.
   (Agar S1, S2, S3 apply nahi kiye to pehle wo karo, warna schema/auth adhure rahenge.)

2) Terminal (project folder mein):
   npx prisma generate
   npm run prisma:migrate -- --name audit-passport
   npx prisma migrate deploy        (Neon ke liye)

3) Local test: npm run dev, phir:
   - Admin > Activity Log kholo: filters, pages, CSV export dekho.
   - Wallet adjust karo: log mein "Details" aaye.

4) Git:
   git add .
   git commit -m "audit log, passport encryption, security checklist"
   git pull origin main
   git push origin main

5) Encryption chalu karna (Vercel par):
   a) Key banao:  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   b) Vercel > Settings > Environment Variables:  DATA_ENCRYPTION_KEY = (wo key)
      Key ka offline backup rakho (phone notes / password manager).
   c) Redeploy.
   d) Purana data encrypt karo (remaining 0 hone tak dohrao):
      curl -H "Authorization: Bearer <CRON_SECRET>" https://thegmtportal.com/api/admin/encrypt-existing

6) Optional: prisma/manual/activity-log-immutable.sql ko Neon > SQL Editor mein ek baar chalao.
