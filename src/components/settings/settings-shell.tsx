"use client";

import { useEffect, useState } from "react";
import { User, Bell, Palette, Building2, IdCard, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Icons live here (not passed from the server) — component references
// can't cross the server/client boundary as plain props.
const ICONS: Record<string, React.ElementType> = {
  profile: User,
  notifications: Bell,
  branding: Palette,
  business: Building2,
  documents: IdCard,
  danger: Trash2,
};

type Section = { id: string; label: string; group: string };

export function SettingsShell({
  title = "Settings",
  subtitle,
  userName,
  roleLabel,
  sections,
  panels,
}: {
  title?: string;
  subtitle: string;
  userName: string;
  roleLabel: string;
  sections: Section[];
  panels: Record<string, React.ReactNode>;
}) {
  const [active, setActive] = useState(sections[0]?.id);

  // Deep links such as /admin/settings#branding
  useEffect(() => {
    const hash = window.location.hash.replace("#", "");
    if (hash && sections.some((s) => s.id === hash)) setActive(hash);
  }, [sections]);

  function select(id: string) {
    setActive(id);
    history.replaceState(null, "", `#${id}`);
  }

  const groups = Array.from(new Set(sections.map((s) => s.group)));

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-500">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Signed in as <strong className="font-semibold text-slate-900">{userName}</strong> · {roleLabel}
        </div>
      </div>

      {/* Phone: horizontal chips */}
      <div className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1 lg:hidden">
        {sections.map((s) => {
          const Icon = ICONS[s.id] ?? User;
          return (
            <button
              key={s.id}
              onClick={() => select(s.id)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition",
                active === s.id
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600"
              )}
            >
              <Icon className="h-4 w-4" />
              {s.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-start gap-7">
        {/* Desktop: side menu */}
        <nav
          aria-label="Settings sections"
          className="sticky top-6 hidden w-60 shrink-0 rounded-2xl border border-slate-200 bg-white p-3 lg:block"
        >
          {groups.map((g, gi) => (
            <div key={g}>
              <p className={cn("mx-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500", gi === 0 ? "mt-2" : "mt-4")}>
                {g}
              </p>
              {sections
                .filter((s) => s.group === g)
                .map((s) => {
                  const Icon = ICONS[s.id] ?? User;
                  const on = active === s.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => select(s.id)}
                      aria-current={on ? "page" : undefined}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition",
                        on
                          ? "bg-indigo-50 font-semibold text-indigo-800"
                          : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      )}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                      {s.label}
                    </button>
                  );
                })}
            </div>
          ))}
        </nav>

        <div className="min-w-0 flex-1">{panels[active]}</div>
      </div>
    </div>
  );
}

// One consistent card for every settings block.
export function SettingsCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 md:p-7">
      <h2 className="text-[17px] font-semibold text-slate-900">{title}</h2>
      {description && <p className="mb-5 mt-1 text-sm text-slate-500">{description}</p>}
      {!description && <div className="mb-4" />}
      {children}
    </section>
  );
}
