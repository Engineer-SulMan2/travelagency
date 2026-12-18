export type CustomerSummary = {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  passportNumber: string | null;
  dateOfBirth: string | null; // YYYY-MM-DD
  notes: string | null;
  tags: string[];
  loyaltyPoints: number;
  createdAt: string;
};