Y4 - STAFF PERMISSIONS (code chalaya nahi gaya, sirf type-check hua)

1) Files apne project mein usi path par replace/add karo (naye: permissions.ts, permission-check.ts, staff.ts, admin/team/page.tsx, team/staff-manager.tsx).
2) Schema badla hai (User.restrictedAdmin, User.permissions):
   npx prisma generate
   npm run prisma:migrate -- --name add_staff_permissions
   npx prisma migrate deploy      (Neon / production)
3) git add . ; git commit -m "staff permissions" ; git pull origin main ; git push origin main

TEST
- Admin ban kar Sidebar mein ab "Team" link hai -> Add staff member -> sirf "Bookings" tick karo.
- Incognito mein staff login karo (email OTP, phir authenticator setup).
- Sidebar mein sirf Bookings wali cheezen. /admin/wallet direct kholo -> "No access".
- Staff se wallet adjust / settings badalne ki koshish -> "You don't have permission".
- Team link staff ko nazar nahi aana chahiye.
- Team page se access edit karo -> staff automatically sign-out hota hai, dobara login par naya access.

LIMITS (sach bataoon)
- Customers/inquiries/bookings ke shared actions page + middleware level par protected hain, har action mein alag check nahi.
- /admin/settings ke liye SETTINGS permission chahiye (apna profile bhi wahin hai).
- Exports client-side hain.
- Purane sessions ke token mein perms nahi hote, lekin layout aur actions DB se check karte hain, isliye access phir bhi sahi lagta hai.
