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

/** Provia mark: a gold house with a doorway cut through to the page behind it. */
/** WhatsApp glyph, filled with currentColor so it takes the button's green. */
export const WhatsAppIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.2 4.79 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm0 1.67c2.2 0 4.27.86 5.82 2.42a8.2 8.2 0 0 1 2.41 5.82c0 4.54-3.7 8.24-8.24 8.24-1.52 0-3.01-.4-4.31-1.19l-.31-.18-3.2.84.85-3.12-.2-.32a8.19 8.19 0 0 1-1.26-4.37c0-4.54 3.7-8.24 8.24-8.24zm4.52 10.37c-.25-.12-1.47-.72-1.69-.8-.23-.09-.39-.13-.56.12-.17.25-.64.8-.79.97-.14.16-.29.18-.54.06-.25-.13-1.05-.39-1.99-1.23-.74-.66-1.23-1.48-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.83-.2-.48-.4-.42-.56-.43h-.48c-.16 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.47-.07 1.47-.6 1.68-1.18.2-.58.2-1.07.14-1.18-.06-.11-.22-.17-.47-.29z" />
  </svg>
);

export function BrandFlag() {
  return (
    <svg width="26" height="24" viewBox="0 0 26 24" aria-hidden style={{ color: "var(--action)" }}>
      <path d="M13 2 24.5 11.5 22 11.5 22 22 4 22 4 11.5 1.5 11.5Z" fill="currentColor" stroke="currentColor" strokeWidth="0.5" strokeLinejoin="round" />
      <rect x="10.2" y="14.5" width="5.6" height="7.5" rx="0.5" fill="var(--ground)" />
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

export const ChartIcon = ({ size = 18, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M2 13.5h12" />
    <rect x="3.5" y="8" width="2.4" height="4.2" rx="0.4" />
    <rect x="7.3" y="5" width="2.4" height="7.2" rx="0.4" />
    <rect x="11.1" y="9.5" width="2.4" height="2.7" rx="0.4" />
  </svg>
);
export const PanelIcon = ({ size = 18, className }: P) => (
  <svg {...base(size)} className={className}>
    <rect x="2" y="3" width="12" height="10" rx="1.5" />
    <path d="M6 3v10" />
  </svg>
);
export const SettingsIcon = ({ size = 18, className }: P) => (
  <svg {...base(size)} className={className}>
    <circle cx="8" cy="8" r="2.2" />
    <path d="M8 1.5v1.4M8 13.1v1.4M14.5 8h-1.4M2.9 8H1.5M12.6 3.4l-1 1M4.4 11.6l-1 1M12.6 12.6l-1-1M4.4 4.4l-1-1" />
  </svg>
);
export const BuildingIcon = ({ size = 18, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M2.5 14h11" />
    <path d="M4 14V3l5-1.3V14" />
    <path d="M9 14V5.6L13 7v7" />
    <path d="M6 5.2v.01M6 7.7v.01M6 10.2v.01M11 9v.01M11 11.2v.01" />
  </svg>
);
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
