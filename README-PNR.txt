PNR / ticket fields (flights)
1) Files usi path par copy karo (schema.prisma bhi).
2) npx prisma generate
3) npm run prisma:migrate -- --name add_booking_pnr      (local)
   npx prisma migrate deploy                              (production)
4) git add . ; git commit -m "Add PNR and ticket fields" ; git pull origin main ; git push origin main
Bookings page par admin ko flight ke saamne "Add PNR" button milta hai.
