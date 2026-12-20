import { redirect } from "next/navigation";
import Link from "next/link";
import { Inter } from "next/font/google";
import { PlaneTakeoff, Layers, Percent, Wallet, FileText } from "lucide-react";
import { auth } from "@/lib/auth";
import { HeroBackgroundVideo } from "@/components/hero-background-video";
import { HomePhoto } from "@/components/home-photo";
import { HomeSearchCard } from "@/components/home-search-card";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

const ADMIN_ROLES = ["SUPER_ADMIN", "AGENCY_ADMIN"] as const;

const ROUTES = [
  { name: "Dubai", sub: "Karachi to Dubai", tint: "#1e3a5f" },
  { name: "Makkah", sub: "Umrah and Hajj packages", tint: "#3b3b2e" },
  { name: "Istanbul", sub: "Packages and hotels", tint: "#4a2c3a" },
  { name: "London", sub: "Flights and visas", tint: "#2b3a42" },
];

const TRUST = [
  { icon: Layers, title: "Four products, one place", desc: "Flights, hotels, packages and visas" },
  { icon: Percent, title: "Your own markup", desc: "Set a percent on every sale" },
  { icon: Wallet, title: "Wallet and credit", desc: "Top up, track and settle with your agency" },
  { icon: FileText, title: "Branded invoices", desc: "Your logo and stamp on every document" },
];

export default async function HomePage() {
  const session = await auth();

  if (session) {
    if ((ADMIN_ROLES as readonly string[]).includes(session.user.role)) redirect("/admin");
    redirect("/agent");
  }

  return (
    <div className={`${inter.className} bg-white text-[#0B1120]`}>
      {/* ---------- Top bar ---------- */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between px-5 sm:h-[76px] sm:px-8">
          <div className="flex items-center gap-10">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#0B1120]">
                <PlaneTakeoff className="h-5 w-5 text-[#D4A03C]" />
              </span>
              <span className="text-xl font-extrabold tracking-tight">GMT Portal</span>
            </Link>
            <nav aria-label="Main" className="hidden h-[76px] items-stretch gap-7 text-sm font-medium text-slate-700 lg:flex">
              <Link href="/login" className="flex items-center border-b-2 border-[#D4A03C] font-semibold text-[#0B1120]">Flights</Link>
              <Link href="/login" className="flex items-center transition hover:text-[#0B1120]">Hotels</Link>
              <Link href="/login" className="flex items-center transition hover:text-[#0B1120]">Packages</Link>
              <Link href="/login" className="flex items-center transition hover:text-[#0B1120]">Visa services</Link>
              <a href="#agencies" className="flex items-center transition hover:text-[#0B1120]">For agencies</a>
            </nav>
          </div>
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link href="/login" className="rounded-[10px] border border-slate-300 px-4 py-2.5 text-sm font-semibold transition hover:bg-slate-50">
              Sign in
            </Link>
            <Link
              href="/register"
              className="hidden rounded-[10px] bg-[#D4A03C] px-4 py-2.5 text-sm font-bold text-[#0B1120] transition hover:bg-[#e0b158] sm:block"
            >
              Register agency
            </Link>
          </div>
        </div>
      </header>

      {/* ---------- Hero + search ---------- */}
      <section className="relative bg-[#0B1120]">
        <div className="absolute inset-0 overflow-hidden">
          <HeroBackgroundVideo />
        </div>
        <div className="relative mx-auto max-w-[1200px] px-5 pb-10 pt-14 text-center sm:px-8 sm:pt-20 lg:pb-0 lg:pt-[92px]">
          <h1 className="text-[2.5rem] font-extrabold leading-[1.08] tracking-[-0.025em] text-white sm:text-[3.4rem] lg:text-[3.5rem]">
            Every booking you sell,
            <br />
            in one portal
          </h1>
          <p className="mx-auto mt-4 max-w-[620px] text-base leading-relaxed text-slate-200 sm:mt-[18px] sm:text-lg">
            Flights, hotels, packages and visas, with your own markup, wallet and branded invoices.
          </p>
          <div className="mx-auto mt-10 max-w-[1100px] text-left lg:mt-[84px] lg:translate-y-24">
            <HomeSearchCard />
          </div>
        </div>
      </section>

      {/* ---------- Trust strip ---------- */}
      <section className="mx-auto max-w-[1200px] px-5 pt-12 sm:px-8 lg:pt-[168px]">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map((t) => (
            <div key={t.title} className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#fbf3df] text-[#8a6a1f]">
                <t.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold">{t.title}</p>
                <p className="mt-0.5 text-[13px] text-slate-600">{t.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Routes ---------- */}
      <section className="mx-auto max-w-[1200px] px-5 py-14 sm:px-8 sm:pt-[88px]">
        <div className="mb-6 flex items-end justify-between gap-4 sm:mb-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8a6a1f]">Popular with agencies</p>
            <h2 className="mt-1.5 text-[1.75rem] font-extrabold tracking-tight sm:text-[2.1rem]">
              Where your customers are going
            </h2>
          </div>
          <Link href="/login" className="hidden shrink-0 border-b-2 border-[#D4A03C] pb-0.5 text-sm font-bold sm:block">
            Sign in to search
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
          {ROUTES.map((r) => (
            <HomePhoto
              key={r.name}
              name={r.name.toLowerCase()}
              tint={r.tint}
              scrim="from-[#0B1120]/0 to-[#0B1120]/80"
              className="h-60 rounded-[18px] sm:h-[300px]"
            >
              <div className="absolute inset-x-4 bottom-4 text-white sm:inset-x-5 sm:bottom-[18px]">
                <p className="text-xl font-bold sm:text-[22px]">{r.name}</p>
                <p className="mt-0.5 text-[13px] text-slate-200">{r.sub}</p>
              </div>
            </HomePhoto>
          ))}
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section id="agencies" className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[22px] bg-[#0B1120] px-7 py-9 text-white sm:px-14 sm:py-11 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-[1.9rem]">Run your agency on GMT Portal</h2>
            <p className="mt-2 text-base text-slate-300">
              Add sub-agents, set markups and send branded invoices from day one.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link href="/register" className="rounded-xl bg-[#D4A03C] px-6 py-3.5 text-[15px] font-bold text-[#0B1120] transition hover:bg-[#e0b158]">
              Register agency
            </Link>
            <Link href="/login" className="rounded-xl border border-slate-600 px-6 py-3.5 text-[15px] font-semibold transition hover:bg-white/10">
              Sign in
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- Footer ---------- */}
      <footer className="mt-16 border-t border-slate-200 sm:mt-[72px]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-5 py-7 text-[13px] text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span className="font-bold text-[#0B1120]">&copy; {new Date().getFullYear()} GMT Portal</span>
          <span>Flights, hotels, packages and visas for agencies</span>
          <span className="flex gap-5">
            <Link href="/login" className="hover:text-[#0B1120]">Sign in</Link>
            <Link href="/register" className="hover:text-[#0B1120]">Register agency</Link>
            <Link href="/register-agent" className="hover:text-[#0B1120]">Sub-agent sign-up</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
