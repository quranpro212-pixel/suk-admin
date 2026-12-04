/**
 * SUK Marketplace logo, in the version for wine backgrounds ("SUK" in cream), followed by an
 * "Admin" tag so staff can tell the console from the storefront. Files in public/brand.
 */
const RATIO = 360 / 147; // logo-on-dark.webp

export function AdminLogo({ height = 40, label = 'Admin' }: { height?: number; label?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <img
        src="/brand/logo-on-dark.webp"
        alt="SUK Marketplace"
        width={Math.round(height * RATIO)}
        height={height}
        draggable={false}
        className="block shrink-0 select-none"
      />
      <span className="rounded-md border border-amber-400/60 px-1.5 py-0.5 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-amber-300 whitespace-nowrap">
        {label}
      </span>
    </span>
  );
}
