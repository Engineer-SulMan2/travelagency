import type { ReactNode } from "react";

/**
 * A photo background with a tinted gradient fallback. Drop the image into
 * public/images/home/<name>.jpg and it appears; until then the tint shows.
 */
export function HomePhoto({
  name,
  tint,
  scrim = "from-[#0B1120]/0 to-[#0B1120]/80",
  className = "",
  children,
}: {
  name: string;
  tint: string;
  scrim?: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        backgroundImage: `url(/images/home/${name}.jpg), linear-gradient(180deg, ${tint}, #0B1120)`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${scrim}`} />
      {children}
    </div>
  );
}
