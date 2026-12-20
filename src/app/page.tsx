import { redirect } from "next/navigation";
import Link from "next/link";
import { Newsreader } from "next/font/google";
import { PlaneTakeoff, ArrowRight, ArrowUpRight } from "lucide-react";
import { auth } from "@/lib/auth";
import { HeroBackgroundVideo } from "@/components/hero-background-video";
import { HomePhoto } from "@/components/home-photo";

const serif = Newsreader({ subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"] });

const ADMIN_ROLES = ["SUPER_ADMIN", "AGENCY_ADMIN"] as const;

const ROUTES = [
  { name: "Dubai", sub: "Karachi to Dubai", tint: "#1e3a5f" },
  { name: "Makkah", sub: "Umrah and Hajj packages", tint: "#3b3b2e" },
  { name: "Istanbul", sub: "Packages and hotels", tint: "#4a2c3a" },
  { name: "London", sub: "Flights and visas", tint: "#2b3a42" },
];

const SERVICES = [
  { key: "flights", name: "Flights", sub: "Live fares, your markup applied", tint: "#27425e", wide: true },
  { key: "hotels", name: "Hotels", sub: "Rooms and vouchers in minutes", tint: "#4a3a2a", wide: false },
  { key: "packages", name: "Packages", sub: "Umrah and holiday bundles", tint: "#2f4a3f", wide: false },
  { key: "visas", name: "Visas", sub: "Track every application", tint: "#3d3354", wide: true },
];

const POINTS = [
  {
    title: "A wallet that reconciles itself",
    desc: "Every booking debits its net cost and credits commission the moment it is confirmed.",
  },
  {
    title: "One rate table for every sub-agent",
    desc: "Set markup and commission per sub-agent, or let revenue tiers raise it as they sell more.",
  },
  {
    title: "A threshold, not a bottleneck",
    desc: "Bookings above your limit wait for sign-off. Everything under it confirms on its own.",
  },
];

const STEPS = [
  { n: "1", title: "Create your agency", desc: "Set currency, markup and approval limit." },
  { n: "2", title: "Invite sub-agents", desc: "Each gets a wallet, a rate and a sign-in." },
  { n: "3", title: "Sell and settle", desc: "Bookings confirm and wallets settle themselves." },
];

const TABS = ["Flights", "Hotels", "Packages", "Visas"];

export default async function HomePage() {
  const session = await auth();

  if (session) {
    if ((ADMIN_ROLES as readonly string[]).includes(session.user.role)) redirect("/admin");
    redirect("/agent");
  }

  return (
    <div className="bg-white text-[#0B1120]">
      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden bg-[#0B1120]">
        <HeroBackgroundVideo />

        <header className="relative mx-auto flex max-w-[1312px] items-center justify-between px-5 py-6 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D4A03C]">
              <PlaneTakeoff className="h-[18px] w-[18px] text-[#0B1120]" />
            </span>
            <span className="text-[15px] font-semibold text-white">GMT Portal</span>
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-8 text-sm text-slate-200 lg:flex">
            <a href="#services" className="transition hover:text-white">Flights</a>
            <a href="#services" className="transition hover:text-white">Hotels</a>
            <a href="#services" className="transition hover:text-white">Packages</a>
            <a href="#services" className="transition hover:text-white">Visas</a>
            <a href="#agencies" className="transition hover:text-white">For agencies</a>
          </nav>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hidden text-sm text-slate-200 transition hover:text-white sm:block">
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-full bg-white px-4 py-2.5 text-[13px] font-semibold text-[#0B1120] transition hover:bg-slate-100 sm:text-sm"
            >
              Create an agency
            </Link>
          </div>
        </header>

        <div className="relative mx-auto flex max-w-[1312px] flex-col gap-8 px-5 pb-14 pt-10 sm:gap-12 sm:px-8 sm:pb-20 sm:pt-16 lg:pt-20">
          <div>
            <h1
              className={`${serif.className} max-w-[820px] text-[2.9rem] leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-[5rem]`}
            >
              Every journey you sell,
              <br />
              <span className="italic text-[#D4A03C]">settled in one place.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
              Book flights, hotels, packages and visas for your customers. Your markup, sub-agent commission and
              wallet balance update on every booking.
            </p>
          </div>

          <div className="max-w-[1010px]">
            <div className="mb-3 flex flex-wrap gap-1.5">
              {TABS.map((t, i) => (
                <span
                  key={t}
                  className={`rounded-full px-4 py-2 text-[13px] font-semibold ${
                    i === 0 ? "bg-white text-[#0B1120]" : "bg-white/15 text-white"
                  }`}
                >
                  {t}
                </span>
              ))}
            </div>
            <Link
              href="/login"
              aria-label="Sign in to search flights"
              className="group block rounded-[20px] bg-white p-3.5 shadow-2xl shadow-black/40 sm:flex sm:items-center sm:pl-2"
            >
              {[
                ["From", "Karachi (KHI)"],
                ["To", "Dubai (DXB)"],
                ["Departure", "Mon, 4 Jan"],
                ["Travellers", "1 adult · Economy"],
              ].map(([label, value], i) => (
                <div
                  key={label}
                  className={`px-4 py-2.5 sm:flex-1 sm:py-1 ${i > 0 ? "border-t border-slate-200 sm:border-l sm:border-t-0" : ""}`}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
                  <p className="mt-0.5 text-base font-semibold text-[#0B1120]">{value}</p>
                </div>
              ))}
              <span className="mt-3 block rounded-[14px] bg-[#D4A03C] px-7 py-4 text-center text-[15px] font-bold text-[#0B1120] transition group-hover:bg-[#e0b158] sm:ml-2 sm:mt-0">
                Search flights
              </span>
            </Link>
            <p className="mt-3 text-[13px] text-slate-300">Sign in to search live fares and book for your customers.</p>
          </div>
        </div>
      </section>

      {/* ---------- Routes ---------- */}
      <section className="mx-auto max-w-[1312px] px-5 py-14 sm:px-8 sm:py-24">
        <div className="mb-6 flex items-end justify-between gap-4 sm:mb-9">
          <div>
            <p className="mb-3 text-[13px] font-semibold uppercase tracking-[0.14em] text-[#8a6a1f]">
              Popular with agencies
            </p>
            <h2 className={`${serif.className} text-[2rem] leading-[1.08] tracking-tight sm:text-5xl`}>
              Where your customers are going
            </h2>
          </div>
          <Link href="/login" className="hidden shrink-0 text-[15px] font-semibold sm:block">
            Sign in to search &rarr;
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {ROUTES.map((r) => (
            <HomePhoto
              key={r.name}
              name={r.name.toLowerCase()}
              tint={r.tint}
              scrim="from-[#0B1120]/0 to-[#0B1120]/80"
              className="h-60 rounded-[22px] sm:h-[360px]"
            >
              <div className="absolute inset-x-5 bottom-5 text-white">
                <p className={`${serif.className} text-[1.65rem] leading-tight sm:text-3xl`}>{r.name}</p>
                <p className="mt-1 text-sm text-slate-200">{r.sub}</p>
              </div>
            </HomePhoto>
          ))}
        </div>
      </section>

      {/* ---------- Services ---------- */}
      <section id="services" className="bg-[#F7F4EC]">
        <div className="mx-auto max-w-[1312px] px-5 py-14 sm:px-8 sm:py-24">
          <h2 className={`${serif.className} mb-6 text-[2rem] leading-[1.08] tracking-tight sm:mb-9 sm:text-5xl`}>
            Everything you sell, in one portal
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:gap-5 lg:grid-cols-6">
            {SERVICES.map((s) => (
              <Link
                key={s.key}
                href="/login"
                className={`group block ${s.wide ? "lg:col-span-2" : "lg:col-span-1"}`}
              >
                <HomePhoto
                  name={s.key}
                  tint={s.tint}
                  scrim="from-[#0B1120]/10 to-[#0B1120]/85"
                  className="h-56 rounded-3xl sm:h-[300px]"
                >
                  <div className="absolute inset-x-6 bottom-6 flex items-end justify-between gap-3 text-white">
                    <div>
                      <p className="text-2xl font-semibold">{s.name}</p>
                      <p className="mt-1 text-[15px] text-slate-200">{s.sub}</p>
                    </div>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#0B1120] transition group-hover:bg-[#D4A03C]">
                      <ArrowUpRight className="h-5 w-5" />
                    </span>
                  </div>
                </HomePhoto>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- For agencies ---------- */}
      <section id="agencies" className="mx-auto flex max-w-[1312px] flex-col gap-8 px-5 py-14 sm:px-8 sm:py-24 lg:flex-row lg:items-center lg:gap-16">
        <HomePhoto
          name="team"
          tint="#2b3a42"
          scrim="from-transparent to-transparent"
          className="min-h-[300px] flex-1 rounded-[28px] lg:min-h-[520px]"
        >
          <div className="absolute bottom-6 left-6 rounded-2xl bg-white px-[18px] py-3.5 shadow-2xl shadow-black/30">
            <p className="text-xs text-slate-600">Commission credited</p>
            <p className="text-xl font-bold text-[#0B1120]">PKR 2,720</p>
          </div>
        </HomePhoto>
        <div className="flex-1">
          <p className="mb-3 text-[13px] font-semibold uppercase tracking-[0.14em] text-[#8a6a1f]">
            For agencies and sub-agents
          </p>
          <h2 className={`${serif.className} mb-6 text-[2rem] leading-[1.08] tracking-tight sm:text-5xl`}>
            Sell through a network without the spreadsheets.
          </h2>
          {POINTS.map((p, i) => (
            <div key={p.title} className="flex gap-4 border-t border-[#e7e2d5] py-5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0B1120] text-sm font-semibold text-[#D4A03C]">
                {i + 1}
              </span>
              <div>
                <p className="text-lg font-semibold">{p.title}</p>
                <p className="mt-1 text-[15px] leading-relaxed text-slate-600">{p.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Steps ---------- */}
      <section className="bg-[#0B1120]">
        <div className="mx-auto flex max-w-[1312px] flex-col gap-7 px-5 py-12 sm:px-8 sm:py-[72px] lg:flex-row lg:gap-10">
          {STEPS.map((s) => (
            <div key={s.n} className="flex flex-1 items-start gap-4">
              <span className={`${serif.className} text-[3.5rem] leading-[0.9] text-[#D4A03C]`}>{s.n}</span>
              <div>
                <p className="text-lg font-semibold text-white">{s.title}</p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-slate-400">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <HomePhoto
        name="cta"
        tint="#3d3354"
        scrim="from-[#0B1120]/60 to-[#0B1120]/80"
        className="flex min-h-[380px] items-center sm:min-h-[440px]"
      >
        <div className="relative mx-auto flex w-full max-w-[1312px] flex-col items-start justify-between gap-8 px-5 py-14 sm:px-8 lg:flex-row lg:items-center">
          <h2 className={`${serif.className} max-w-[640px] text-[2.1rem] leading-[1.05] tracking-tight text-white sm:text-6xl`}>
            Set up your agency this afternoon, <span className="italic text-[#D4A03C]">not this quarter.</span>
          </h2>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/register"
              className="flex items-center gap-2 rounded-full bg-[#D4A03C] px-7 py-4 text-base font-bold text-[#0B1120] transition hover:bg-[#e0b158]"
            >
              Create an agency <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="rounded-full border border-white/50 px-7 py-4 text-base text-white transition hover:bg-white/10"
            >
              Sign in
            </Link>
          </div>
        </div>
      </HomePhoto>

      {/* ---------- Footer ---------- */}
      <footer className="border-t border-[#e7e2d5] bg-white">
        <div className="mx-auto max-w-[1312px] px-5 pb-8 pt-14 sm:px-8">
          <div className="grid grid-cols-2 gap-8 lg:grid-cols-[2fr_1fr_1fr]">
            <div className="col-span-2 lg:col-span-1">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0B1120]">
                  <PlaneTakeoff className="h-[18px] w-[18px] text-[#D4A03C]" />
                </span>
                <span className="text-[15px] font-semibold">GMT Portal</span>
              </div>
              <p className="mt-3.5 max-w-[280px] text-sm leading-relaxed text-slate-600">
                Booking, wallet and commission software for travel agencies and their sub-agents.
              </p>
            </div>
            <div>
              <p className="mb-3.5 text-[13px] font-semibold">Product</p>
              <ul className="space-y-2.5 text-sm text-slate-600">
                <li><a href="#services" className="hover:text-[#0B1120]">Flights</a></li>
                <li><a href="#services" className="hover:text-[#0B1120]">Hotels</a></li>
                <li><a href="#services" className="hover:text-[#0B1120]">Packages</a></li>
                <li><a href="#services" className="hover:text-[#0B1120]">Visas</a></li>
              </ul>
            </div>
            <div>
              <p className="mb-3.5 text-[13px] font-semibold">Agency</p>
              <ul className="space-y-2.5 text-sm text-slate-600">
                <li><Link href="/register" className="hover:text-[#0B1120]">Create an agency</Link></li>
                <li><Link href="/login" className="hover:text-[#0B1120]">Sign in</Link></li>
                <li><Link href="/register-agent" className="hover:text-[#0B1120]">Sub-agent sign-up</Link></li>
              </ul>
            </div>
          </div>
          <p className="mt-10 text-[13px] text-slate-500">
            &copy; {new Date().getFullYear()} GMT Portal. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
