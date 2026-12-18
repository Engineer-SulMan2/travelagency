import type { NotificationType } from "@prisma/client";

// SYSTEM (security alerts, failed-login warnings) is deliberately missing:
// it can't be switched off.
export const MUTABLE_TYPES: { type: NotificationType; label: string; hint: string }[] = [
  { type: "NEW_BOOKING", label: "New bookings", hint: "When a booking is made or approved" },
  { type: "BOOKING_CANCELLED", label: "Cancellations", hint: "When a booking is cancelled or amended" },
  { type: "LOW_WALLET_BALANCE", label: "Low wallet balance", hint: "When a wallet drops below the limit" },
  { type: "COMMISSION_EARNED", label: "Commission & payouts", hint: "Commission credited or paid out" },
  { type: "SUB_AGENT_STATUS_CHANGED", label: "Sub-agent updates", hint: "Sign-ups, approvals, suspensions" },
  { type: "CUSTOMER_UPLOAD", label: "Customer uploads", hint: "Documents sent through the portal link" },
  { type: "REQUEST_UPDATE", label: "Amendment requests", hint: "Requests sent, approved or rejected" },
  { type: "VISA_STATUS", label: "Visa status changes", hint: "Visa moves to a new stage" },
  { type: "PRICE_ALERT", label: "Fare price alerts", hint: "A watched route drops to your target price" },
  { type: "CUSTOMER_BIRTHDAY", label: "Customer birthdays", hint: "A customer you added has a birthday today" },
];