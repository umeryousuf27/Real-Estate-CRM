import { normalizePhone } from "@/server/domain/rules";

/** Client-side field checks with the prototype's copy. The server contracts check again. */
export const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

export const checks = {
  email: (v: string) => (!v.trim() ? "Enter your email" : emailOk(v.trim()) ? "" : "Enter an email like name@agency.pk"),
  password: (v: string) => (v ? "" : "Enter your password"),
  agency: (v: string) => (v.trim() ? "" : "Enter your agency's name"),
  phone: (v: string) => (!v.trim() ? "Enter a mobile number" : normalizePhone(v) ? "" : "Enter a mobile number like 300 1234567"),
  newPassword: (v: string) => (!v ? "Choose a password" : v.length < 8 ? "Use at least 8 characters" : ""),
};

/** "03001234567" -> "300 1234567", as the field shows it after blur; unchanged when not a mobile number. */
export function formatMobile(v: string) {
  const n = normalizePhone(v);
  return n ? `${n.slice(2, 5)} ${n.slice(5)}` : v;
}
