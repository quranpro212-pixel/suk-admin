import { useId } from 'react';

/**
 * SUK brand mark: a gold shopping bag carrying a location pin — buy from sellers near you,
 * anywhere in Nigeria — on the brand wine. Pure SVG, so it stays crisp from 16px favicons
 * to print. Keep in sync with app/icon.svg and the admin favicon.
 */
export function LogoMark({ size = 32, className = '', title = 'SUK Marketplace' }: { size?: number; className?: string; title?: string | null }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title ?? undefined}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8E2241" />
          <stop offset="1" stopColor="#420818" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F2D896" />
          <stop offset="1" stopColor="#D8A32F" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${id}-bg)`} />
      {/* bag handle */}
      <path d="M24.5 25v-3.5a7.5 7.5 0 0 1 15 0V25" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="3.6" strokeLinecap="round" />
      {/* bag body */}
      <path d="M17.6 24h28.8a2 2 0 0 1 2 1.8l2.3 23.4a4.2 4.2 0 0 1-4.2 4.6H17.5a4.2 4.2 0 0 1-4.2-4.6l2.3-23.4a2 2 0 0 1 2-1.8z" fill={`url(#${id}-gold)`} />
      {/* location pin */}
      <path d="M32 30.2a7.3 7.3 0 0 1 7.3 7.3c0 5.1-7.3 11.6-7.3 11.6s-7.3-6.5-7.3-11.6a7.3 7.3 0 0 1 7.3-7.3z" fill="#550B20" />
      <circle cx="32" cy="37.4" r="2.7" fill="#F2D896" />
    </svg>
  );
}
