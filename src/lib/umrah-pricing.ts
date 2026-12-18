// Pure helpers (no database) — shared by the builder form's live preview and
// the server action that actually creates the packages.

export const SHARING = {
  quad: { label: "Quad (4 per room)", short: "Quad", capacity: 4 },
  triple: { label: "Triple (3 per room)", short: "Triple", capacity: 3 },
  double: { label: "Double (2 per room)", short: "Double", capacity: 2 },
} as const;

export type SharingKey = keyof typeof SHARING;

export type RoomRates = { quad: number; triple: number; double: number }; // PKR per ROOM per night

export type UmrahCosts = {
  flight: number; // per person
  visa: number; // per person
  transport: number; // per person
  extras: number; // ziyarat, meals, etc. per person
  makkahNights: number;
  madinahNights: number;
  makkahRoom: RoomRates;
  madinahRoom: RoomRates;
};

export function pricePerPerson(c: UmrahCosts, share: SharingKey): number {
  const cap = SHARING[share].capacity;
  const hotels = (c.makkahNights * c.makkahRoom[share] + c.madinahNights * c.madinahRoom[share]) / cap;
  return Math.round(c.flight + c.visa + c.transport + c.extras + hotels);
}