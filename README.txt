Files apne paths par copy karo (schema.prisma poori file hai, sirf User model mein 3 lines add hui hain).

DATABASE (zaroori): Neon console > SQL Editor mein ye chalao:
  ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "cnicNumber" TEXT;
  ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "city" TEXT;
  ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "address" TEXT;
Phir: npx prisma generate

git add . ; git commit -m "Sub-agent CNIC and location" ; git pull origin main ; git push origin main
