BATCH Y: CAPTCHA, password check, security alerts, document encryption
======================================================================
Code sandbox mein chalaya nahi gaya (sirf type check hua). Schema change NAHI hai,
isliye koi prisma migration nahi chahiye.

Ye zip Z-batch ke upar bana hai: otp.ts, totp-setup.ts, security.ts, login page,
register-agent-form.tsx aur next.config.ts ke andar Z wali changes bhi shamil hain.
Zip ko project ki ROOT mein extract karo (overwrite). Phir git add / commit / push.

NAYE ENV VARS (Vercel, phir redeploy)
  CAPTCHA (optional, na dalo to CAPTCHA band rehta hai):
    NEXT_PUBLIC_TURNSTILE_SITE_KEY
    TURNSTILE_SECRET_KEY
    -> dash.cloudflare.com > Turnstile > Add site > domain: thegmtportal.com (aur www.thegmtportal.com),
       widget mode "Managed" > dono keys copy karo.
  ALERTS (optional):
    ALERT_LARGE_AMOUNT_PKR  (default 200000; is se bari wallet adjustment / payout par admins ko alert)

PURANE DOCUMENTS ENCRYPT KARNA (DATA_ENCRYPTION_KEY set hona zaroori hai)
  curl -H "Authorization: Bearer <CRON_SECRET>" https://thegmtportal.com/api/admin/encrypt-existing
  Bar bar chalao jab tak "remaining": 0 na ho (har call mein 15 documents).
  IMPORTANT: ab passport scans bhi is key se encrypted hote hain. DATA_ENCRYPTION_KEY ka
  offline backup zaroor rakho, kho gayi to scans wapas nahi aayenge.

KYA BADLA
  1) Naya password ab kam az kam 8 characters, aam passwords (password123 wagaira) aur email/naam
     wale passwords reject, aur haveibeenpwned ki leaked list se check (sirf SHA-1 ke pehle 5
     characters bheje jate hain, password nahi). Purane passwords waise hi chalte hain.
  2) Login, register, register-agent, forgot-password par Cloudflare CAPTCHA.
  3) Alerts (in-app + email): password change/reset, 2FA band, naye backup codes, backup code se
     login, IP restriction change, bari wallet adjustment, bara payout, aur ek IP se 15 minute
     mein 10+ galat logins.
  4) Documents (passport scans) database mein encrypted.

TEST
  Y1  Security > Change password: "password123" ya 7 characters wala reject hona chahiye.
      Koi mashhoor leaked password (jaise "Password@123") daalo: breach wala message aa sakta hai.
      Turnstile keys lagane ke baad login page par widget dikhe, aur solve hone tak button disabled ho.
  Y2  Password change karo: email aur notification "Your password was changed" aani chahiye.
      Wallet adjust test ke liye Vercel mein ALERT_LARGE_AMOUNT_PKR=1000 rakh kar test sub-agent par
      PKR 1500 adjust karo: sab admins ko "Large wallet adjustment" alert aaye. Phir env hata do.
      Burst: 10 alag galat emails se galat password daalo (ek hi network se) > SUPER_ADMIN ko alert.
  Y3  Sub-agent ke liye naya document upload karo, kholo/download karo (theek chalna chahiye).
      Neon mein: select left("fileData",8) from sub_agent_documents order by "createdAt" desc limit 1;
      -> "enc:v1:" aana chahiye. Phir encrypt-existing chala kar purane documents bhi check karo.
