FLIGHTS DESIGN (code chalaya nahi gaya, sirf type-check hua; schema/migration nahi)

Files apne project mein usi path par rakho:
  src/components/flights/flight-steps.tsx            (naya: 4-step progress bar)
  src/components/flights/flight-summary-card.tsx     (naya: flight + fare summary)
  src/components/flights/booking-review.tsx          (naya look: passengers + summary + Confirm)
  src/components/flights/booking-confirmation.tsx    (naya look: reference + flight/payment cards)
  src/components/flights/flight-booking-flow.tsx     (steps bar, passengers ke saath summary)

Phir: git add . ; git commit -m "flights design" ; git pull origin main ; git push origin main

TEST: Flights kholo -> search -> Select -> passenger details (right side summary) -> Review (Confirm booking summary ke andar) -> Confirmed (View bookings / Search another flight).
Nahi badla: search form, results cards aur filters wahi hain.
Design mein jo Download ticket / WhatsApp share / wallet balance tha woh abhi nahi lagaya (data/feature app mein nahi hai).

UPDATE: "Download ticket" button
  src/stores/booking-store.ts (booking id save hota hai) aur booking-confirmation.tsx / flight-booking-flow.tsx update hui hain.
  Confirmed screen par: "Download ticket" (trip summary page, wahan "Print / Save as PDF" dabao), "Invoice", "View bookings", "Search another flight".
