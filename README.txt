Sab files apne paths par copy karo (package.json aur package-lock.json bhi).

Phir apne computer par:
  npm install
  npx prisma generate
  npm run build        <- error aaye to push mat karo, mujhe bhej do
  npm run dev          <- login (OTP), flights search, admin page test karo

Phir:
  git add .
  git commit -m "Security S5: upgrade next and next-auth, harden API routes"
  git pull origin main
  git push origin main
