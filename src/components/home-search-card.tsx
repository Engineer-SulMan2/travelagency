"use client";

import { useState } from "react";
import Link from "next/link";
import { PlaneTakeoff, BedDouble, Briefcase, IdCard, ArrowLeftRight, CalendarDays, UserRound, ChevronDown, Search } from "lucide-react";

type Field = { label: string; value: string; icon?: "swap" | "cal" | "user" | "chev" };

const TABS: { key: string; label: string; icon: React.ElementType; fields: Field[]; cta: string }[] = [
  {
    key: "flights",
    label: "Flights",
    icon: PlaneTakeoff,
    cta: "Sign in to search",
    fields: [
      { label: "From", value: "Karachi (KHI)", icon: "swap" },
      { label: "To", value: "Dubai (DXB)", icon: "swap" },
      { label: "Dates", value: "12 Jan to 19 Jan", icon: "cal" },
      { label: "Travellers", value: "2 adults, 1 child", icon: "user" },
      { label: "Class", value: "Economy", icon: "chev" },
    ],
  },
  {
    key: "hotels",
    label: "Hotels",
    icon: BedDouble,
    cta: "Sign in to search",
    fields: [
      { label: "City", value: "Makkah", icon: "swap" },
      { label: "Check-in", value: "12 Jan", icon: "cal" },
      { label: "Check-out", value: "19 Jan", icon: "cal" },
      { label: "Guests", value: "2 adults", icon: "user" },
      { label: "Rooms", value: "1 room", icon: "chev" },
    ],
  },
  {
    key: "packages",
    label: "Packages",
    icon: Briefcase,
    cta: "Sign in to browse",
    fields: [
      { label: "Package type", value: "Umrah", icon: "chev" },
      { label: "Departure city", value: "Karachi", icon: "swap" },
      { label: "Month", value: "January 2027", icon: "cal" },
      { label: "Travellers", value: "4 adults", icon: "user" },
    ],
  },
  {
    key: "visa",
    label: "Visa",
    icon: IdCard,
    cta: "Sign in to apply",
    fields: [
      { label: "Country", value: "United Arab Emirates", icon: "swap" },
      { label: "Visa type", value: "30 days tourist", icon: "chev" },
      { label: "Travel date", value: "12 Jan", icon: "cal" },
      { label: "Applicants", value: "2 adults", icon: "user" },
    ],
  },
];

const ICONS = { swap: ArrowLeftRight, cal: CalendarDays, user: UserRound, chev: ChevronDown };

export function HomeSearchCard() {
  const [active, setActive] = useState("flights");
  const tab = TABS.find((t) => t.key === active) ?? TABS[0];

  return (
    <div>
      <div role="tablist" aria-label="What do you want to search?" className="flex gap-1 pl-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const on = t.key === active;
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={on}
              onClick={() => setActive(t.key)}
              className={`flex items-center gap-2 rounded-t-xl px-4 py-3 text-[13px] font-semibold transition sm:px-5 sm:text-sm ${
                on ? "bg-white text-[#0B1120]" : "text-slate-200 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>
      <Link
        href="/login"
        aria-label={tab.cta}
        className="block rounded-b-[20px] rounded-tr-[20px] bg-white p-4 shadow-2xl shadow-black/30 sm:p-6"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:items-stretch">
          {tab.fields.map((f) => {
            const Icon = f.icon ? ICONS[f.icon] : null;
            return (
              <div
                key={f.label}
                className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border border-slate-300 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500">{f.label}</p>
                  <p className="truncate text-[15px] font-semibold text-[#0B1120]">{f.value}</p>
                </div>
                {Icon && <Icon className="h-[18px] w-[18px] shrink-0 text-slate-500" />}
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-slate-600">Search and book after you sign in. Fares show your agency markup.</p>
          <span className="flex items-center justify-center gap-2.5 rounded-xl bg-[#0B1120] px-7 py-3.5 text-[15px] font-bold text-white">
            <Search className="h-[18px] w-[18px]" />
            {tab.cta}
          </span>
        </div>
      </Link>
    </div>
  );
}
