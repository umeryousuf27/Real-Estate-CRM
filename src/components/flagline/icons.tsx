/** Inline SVG icons in one stroke weight. Decorative by default (aria-hidden); pass a label when meaningful. */
import type { Temperature } from "@/server/domain/types";

type P = { size?: number; className?: string };
const base = (size: number) => ({ width: size, height: size, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true });

export function FlagIcon({ temperature, size = 18 }: { temperature: Temperature; size?: number }) {
  return (
    <svg className={temperature} width={(size * 14) / 18} height={size} viewBox="0 0 14 18" aria-hidden>
      <path d="M1.5 1v16" stroke="currentColor" strokeWidth="2" />
      <path d="M2 2l11 4-11 4z" fill="currentColor" />
    </svg>
  );
}

export function BrandFlag() {
  return (
    <svg width="16" height="22" viewBox="0 0 16 22" aria-hidden style={{ color: "var(--pin)" }}>
      <path d="M2 1v20" stroke="var(--ink)" strokeWidth="2" />
      <path d="M3 2l12 4-12 4z" fill="currentColor" stroke="var(--ink)" strokeLinejoin="round" />
    </svg>
  );
}

export function Pin({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} width="14" height="12" viewBox="0 0 14 12" aria-hidden>
      <path d="M1 1h12L7 11z" fill="var(--pin)" stroke="var(--ink)" strokeLinejoin="round" />
    </svg>
  );
}

export const ClockIcon = ({ size = 13, className }: P) => (
  <svg {...base(size)} viewBox="0 0 14 14" strokeWidth={1.8} className={className}>
    <circle cx="7" cy="7" r="5.8" />
    <path d="M7 3.8V7l2.2 1.5" />
  </svg>
);
export const CheckIcon = ({ size = 18, className }: P) => (
  <svg {...base(size)} viewBox="0 0 18 18" strokeWidth={1.8} className={className}>
    <path d="M3.5 9.5l3.5 3.5 7.5-8" />
  </svg>
);
export const PhoneIcon = ({ size = 16, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M5.5 2.5h-2a1 1 0 0 0-1 1.1A12 12 0 0 0 12.4 13.5a1 1 0 0 0 1.1-1v-2l-3-1-1.3 1.3a8 8 0 0 1-3-3L7.5 6.5l-1-3z" />
  </svg>
);
export const ChatIcon = ({ size = 16, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M2.5 13.5l1-3a5.5 5.5 0 1 1 2 2z" />
  </svg>
);
export const SiteIcon = ({ size = 16, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M2.5 13.5h11M4 13.5V7l4-3.5L12 7v6.5M6.5 13.5v-3h3v3" />
  </svg>
);
export const PeopleIcon = ({ size = 16, className }: P) => (
  <svg {...base(size)} className={className}>
    <circle cx="5.5" cy="5.5" r="2" />
    <circle cx="11" cy="6" r="1.6" />
    <path d="M1.8 13c.4-2.2 1.9-3.5 3.7-3.5s3.3 1.3 3.7 3.5M9.6 9.7c1.9-.4 3.9.6 4.6 3.3" />
  </svg>
);
export const CalendarIcon = ({ size = 16, className }: P) => (
  <svg {...base(size)} className={className}>
    <rect x="2.5" y="3.5" width="11" height="10" rx="1" />
    <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" />
  </svg>
);
export const TapeIcon = ({ size = 16, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M1.5 11.5h13M3.5 11.5v-3M6.5 11.5v-2M9.5 11.5V6M12.5 11.5v-2" />
  </svg>
);
export const StageIcon = ({ size = 16, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M2 12h12M4 12V9M8 12V7M12 12V5" />
  </svg>
);
export const PlusIcon = ({ size = 16, className }: P) => (
  <svg {...base(size)} strokeWidth={2} className={className}>
    <path d="M8 2.5v11M2.5 8h11" />
  </svg>
);
export const EditIcon = ({ size = 16, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M3 13l1-3.5L11 2.5l2.5 2.5L6.5 12z" />
  </svg>
);
export const NoteIcon = ({ size = 16, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M3 2.5h7l3 3v8H3z" />
    <path d="M5.5 8h5M5.5 10.5h3" />
  </svg>
);
export const LockIcon = ({ size = 12, className }: P) => (
  <svg {...base(size)} viewBox="0 0 12 12" className={className}>
    <rect x="2" y="5.5" width="8" height="5.5" rx="1" />
    <path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" />
  </svg>
);
export const ChevronLeft = ({ size = 16, className }: P) => (
  <svg {...base(size)} strokeWidth={1.6} className={className}>
    <path d="M10 3L5 8l5 5" />
  </svg>
);
export const ChevronRight = ({ size = 16, className }: P) => (
  <svg {...base(size)} strokeWidth={1.6} className={className}>
    <path d="M6 3l5 5-5 5" />
  </svg>
);
export const SortIcon = ({ size = 10, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden className={className}>
    <path d="M2 6.5L5 3.5 8 6.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);
export const MoreIcon = ({ size = 16, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M3 8h.01M8 8h.01M13 8h.01" strokeWidth={2.4} />
  </svg>
);
export const SignOutIcon = ({ size = 16, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M6.5 2.5h-3v11h3M10 5l3 3-3 3M13 8H6" />
  </svg>
);
export const AlertIcon = ({ size = 14, className }: P) => (
  <svg {...base(size)} strokeWidth={1.8} className={className}>
    <circle cx="8" cy="8" r="6.5" />
    <path d="M8 4.5v4M8 11v.5" />
  </svg>
);
