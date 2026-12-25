import { leadFilters, type LeadFilters } from "@/contracts";

export type View = "list" | "board";
export type SearchParams = Record<string, string | string[] | undefined>;

const FILTER_KEYS = ["q", "stage", "projectId", "source", "qualified", "temperature"] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

/** Reads filters and sort from the URL. A bad value is dropped on its own instead of resetting every filter. */
export function parseFilters(sp: SearchParams): LeadFilters {
  const shape = leadFilters.shape;
  const clean: Record<string, string> = {};
  for (const key of Object.keys(shape) as (keyof typeof shape)[]) {
    const raw = sp[key];
    const v = Array.isArray(raw) ? raw[0] : raw;
    if (v && shape[key].safeParse(v).success) clean[key] = v;
  }
  return leadFilters.parse(clean);
}

export const activeFilters = (f: Partial<LeadFilters>) => FILTER_KEYS.filter((k) => !!f[k]).length;

/** The query string for filters, sort and view. Defaults are left out so a plain /leads stays plain. */
export function toQuery(f: Partial<LeadFilters>, view?: View): string {
  const p = new URLSearchParams();
  for (const k of FILTER_KEYS) {
    const v = f[k]?.trim();
    if (v) p.set(k, v);
  }
  if (f.sort && f.sort !== "recent") p.set("sort", f.sort);
  if (f.dir && f.dir !== "asc") p.set("dir", f.dir);
  if (view) p.set("view", view);
  const s = p.toString();
  return s ? `?${s}` : "";
}
