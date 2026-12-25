"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FieldError, FormAlert } from "@/components/flagline/field";
import { ChevronLeft, FlagIcon, LockIcon } from "@/components/flagline/icons";
import { useToast } from "@/components/flagline/toast";
import { formatBudget } from "@/server/domain/rules";
import {
  PROPERTY_TYPE_LABEL,
  PROPERTY_TYPES,
  PURPOSE_LABEL,
  PURPOSES,
  SIZE_UNIT_LABEL,
  SIZE_UNITS,
  SOURCE_LABEL,
  SOURCES,
  STAGE_LABEL,
  STAGES,
  TEMPERATURE_LABEL,
  TEMPERATURES,
  type Role,
} from "@/server/domain/types";
import type { LeadDetail, selectOptions } from "@/server/queries";
import { checkPhoneAction, saveLeadAction } from "./actions";
import { formErrors, localMobile, validate, toInput, type Values } from "./form-schema";
import s from "./lead-form.module.css";

type Options = ReturnType<typeof selectOptions>;
type Dupe = { id?: string; name?: string; visible: boolean } | null;

/** Order of the fields that can show an error, for the count and for focusing the first one. */
const ERROR_ORDER = ["name", "phone", "email", "project", "agent", "size", "budget"] as const;
const FOCUS_ID: Record<string, string> = { budget: "min" };

const str = (n?: number) => (n == null ? "" : String(n));

function initial(lead: LeadDetail["lead"] | undefined, viewerId: string): Values {
  return {
    name: lead?.name ?? "",
    phone: lead ? lead.phone.replace(/^0/, "") : "",
    email: lead?.email ?? "",
    projectId: lead?.projectId ?? "",
    stage: lead?.stage ?? "new",
    source: lead?.source ?? "meta_ad",
    assignedTo: lead?.assignedTo ?? viewerId,
    qualified: lead?.qualified ? "1" : "0",
    temperature: lead?.storedTemperature ?? "warm",
    propertyType: lead?.propertyType ?? "",
    sizeValue: str(lead?.sizeValue),
    sizeUnit: lead?.sizeUnit ?? "sq_yd",
    purpose: lead?.purpose ?? "",
    budgetMinLakh: str(lead?.budgetMinLakh),
    budgetMaxLakh: str(lead?.budgetMaxLakh),
    otherRequirements: lead?.otherRequirements ?? "",
  };
}

const countText = (n: number) => (n === 1 ? "One field needs fixing before you can save." : `${n} fields need fixing before you can save.`);

export function LeadForm({ lead, options, viewer }: { lead?: LeadDetail["lead"]; options: Options; viewer: { id: string; role: Role } }) {
  const router = useRouter();
  const toast = useToast();
  const canAssign = viewer.role !== "agent";
  // New leads go to the first agent by default (the prototype picks Kamran); agents always own what they add.
  const [v, setV] = useState<Values>(() => initial(lead, options.team.find((u) => u.role === "agent")?.id ?? viewer.id));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [alert, setAlert] = useState<string>();
  const [dupe, setDupe] = useState<Dupe>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const dirtyRef = useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);
  const locked = !!lead?.visited;
  const back = lead ? { href: `/leads/${lead.id}`, text: lead.name } : { href: "/leads", text: "Leads" };

  // Unsaved-changes guard: leaving the page (reload, close) and in-app links, including the sidebar.
  useEffect(() => {
    const unload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) e.preventDefault();
    };
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!dirtyRef.current || !a || a.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      if (new URL(a.href).origin !== location.origin) return;
      if (!window.confirm("You have unsaved changes. Leave without saving?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    return () => {
      removeEventListener("beforeunload", unload);
      document.removeEventListener("click", click, true);
    };
  }, []);

  /** Re-check one field against the next values. */
  const check = (field: string, next: Values = v) => {
    const msg = validate(next, canAssign)[field];
    setErrors((e) => {
      const out = { ...e };
      if (msg) out[field] = msg;
      else delete out[field];
      return out;
    });
  };

  const set = (k: keyof Values, value: string, field?: string) => {
    const next = { ...v, [k]: value } as Values;
    setV(next);
    setDirty(true);
    // A field that shows an error clears it as soon as it's right.
    if (field && errors[field]) check(field, next);
    return next;
  };

  const phoneBlur = async () => {
    const formatted = localMobile(v.phone);
    if (formatted !== v.phone) setV((x) => ({ ...x, phone: formatted }));
    if (v.phone) check("phone");
    const res = await checkPhoneAction(v.phone, lead?.id);
    setDupe(res.ok ? (res.data as Dupe) : null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate(v, canAssign);
    const bad = ERROR_ORDER.filter((f) => errs[f]);
    setErrors(errs);
    if (bad.length) {
      setAlert(countText(bad.length));
      document.getElementById(FOCUS_ID[bad[0]] ?? bad[0])?.focus();
      return;
    }
    setAlert(undefined);
    setSaving(true);
    const res = await saveLeadAction(lead?.id ?? null, toInput(v, canAssign));
    if (!res.ok) {
      setSaving(false);
      const fe = formErrors(res.error.fields);
      const n = Object.keys(fe).length;
      setErrors(fe);
      setAlert(n ? countText(n) : res.error.message);
      const first = ERROR_ORDER.find((f) => fe[f]);
      if (first) document.getElementById(FOCUS_ID[first] ?? first)?.focus();
      return;
    }
    dirtyRef.current = false;
    setDirty(false);
    const saved = res.data as { id: string; name: string };
    // Undo of a new lead removes it, so leave its page for the list.
    toast(lead ? "Changes saved" : `${saved.name} added`, res.undoId, lead ? undefined : () => router.push("/leads"));
    router.push(`/leads/${saved.id}`);
  };

  const a = (f: string, extra = "") => ({ "aria-invalid": !!errors[f], "aria-describedby": `${extra}${f}-err`.trim() });
  // Live lakh/crore readout, hidden while either box isn't a number.
  const num = (x: string) => (/^\d+(\.\d+)?$/.test(x.trim()) ? +x : undefined);
  const badNumber = [v.budgetMinLakh, v.budgetMaxLakh].some((x) => x.trim() && num(x) === undefined);
  const budget = badNumber ? null : formatBudget(num(v.budgetMinLakh), num(v.budgetMaxLakh));

  /** Optional single choices: a second tap on the chosen chip clears it. */
  const clearable = (k: "propertyType" | "purpose", value: string) => ({
    checked: v[k] === value,
    onChange: () => set(k, value),
    onClick: () => v[k] === value && set(k, ""),
  });

  return (
    <div className={s.root}>
      <Link className={s.crumb} href={back.href}>
        <ChevronLeft />
        <span>{back.text}</span>
      </Link>
      <h1 className={`h1 ${s.title}`}>{lead ? `Edit ${lead.name}` : "Add lead"}</h1>
      <p className={s.lede}>{lead ? "Changes show on the lead and everywhere it appears." : "Name, number and project are enough to start. New leads start as non-qualified and warm; change them if you know more."}</p>

      <form className={s.form} noValidate onSubmit={submit}>
        <FormAlert message={alert} />

        <fieldset className={s.fieldset}>
          <legend className={s.legend}>Contact</legend>
          <div className={`field ${s.full}`}>
            <label htmlFor="name">Name</label>
            <input
              id="name"
              required
              maxLength={60}
              autoComplete="off"
              value={v.name}
              onChange={(e) => set("name", e.target.value, "name")}
              onBlur={() => v.name && check("name")}
              {...a("name")}
            />
            <FieldError id="name" message={errors.name} />
          </div>
          <div className="field">
            <label htmlFor="phone">Mobile number</label>
            <div className={s.tel}>
              <span aria-hidden>+92</span>
              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                required
                placeholder="300 1234567"
                maxLength={13}
                autoComplete="off"
                value={v.phone}
                onChange={(e) => {
                  set("phone", e.target.value, "phone");
                  setDupe(null);
                }}
                onBlur={phoneBlur}
                {...a("phone", "phone-hint phone-dupe ")}
              />
            </div>
            <p className="hint" id="phone-hint">
              Pakistan (+92) mobile, used for WhatsApp
            </p>
            <FieldError id="phone" message={errors.phone} />
            {dupe && (
              <p className={s.dupe} id="phone-dupe" role="status">
                {dupe.visible ? (
                  <>
                    This number is already on {dupe.name}’s lead. <Link href={`/leads/${dupe.id}`}>Open that lead</Link>
                  </>
                ) : (
                  "This number is already on another agent’s lead."
                )}
              </p>
            )}
          </div>
          <div className="field">
            <label htmlFor="email">
              Email <span className="opt">(optional)</span>
            </label>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="off"
              value={v.email}
              onChange={(e) => set("email", e.target.value, "email")}
              onBlur={() => v.email && check("email")}
              {...a("email")}
            />
            <FieldError id="email" message={errors.email} />
          </div>
        </fieldset>

        <fieldset className={s.fieldset}>
          <legend className={s.legend}>Project and pipeline</legend>
          <div className="field">
            <label htmlFor="project">Project</label>
            <select
              id="project"
              required
              value={v.projectId}
              onChange={(e) => {
                const next = set("projectId", e.target.value);
                check("project", next);
              }}
              {...a("project")}
            >
              <option value="">Choose a project</option>
              {options.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <FieldError id="project" message={errors.project} />
          </div>
          <div className="field">
            <label htmlFor="stage">Stage</label>
            <select id="stage" value={v.stage} onChange={(e) => set("stage", e.target.value)}>
              {STAGES.map((st) => (
                <option key={st} value={st}>
                  {STAGE_LABEL[st]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="source">Source</label>
            <select id="source" value={v.source} onChange={(e) => set("source", e.target.value)}>
              {SOURCES.map((x) => (
                <option key={x} value={x}>
                  {SOURCE_LABEL[x]}
                </option>
              ))}
            </select>
          </div>
          {canAssign && (
            <div className="field">
              <label htmlFor="agent">Assigned to</label>
              <select id="agent" value={v.assignedTo} onChange={(e) => set("assignedTo", e.target.value, "agent")} {...a("agent")}>
                {options.team.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              <FieldError id="agent" message={errors.agent} />
            </div>
          )}
          <div className={`field ${s.full}`}>
            <span className="lbl" id="qual-lbl">
              Qualification
            </span>
            <div className="chips" role="radiogroup" aria-labelledby="qual-lbl">
              {(["1", "0"] as const).map((q) => (
                <label key={q}>
                  <input type="radio" name="qualified" value={q} checked={v.qualified === q} onChange={() => set("qualified", q)} />
                  {q === "1" ? "Qualified" : "Non-qualified"}
                </label>
              ))}
            </div>
          </div>
          <div className={`field ${s.full}`}>
            <span className="lbl" id="temp-lbl">
              Temperature
            </span>
            <div className="chips" role="radiogroup" aria-labelledby="temp-lbl">
              {TEMPERATURES.map((t) => (
                <label key={t}>
                  {/* A confirmed site visit makes the lead hot, so temperature is fixed after a visit. */}
                  <input type="radio" name="temperature" value={t} checked={(locked ? "hot" : v.temperature) === t} disabled={locked} onChange={() => set("temperature", t)} />
                  <FlagIcon temperature={t} size={14} />
                  {TEMPERATURE_LABEL[t]}
                  {locked && t === "hot" && <LockIcon />}
                </label>
              ))}
            </div>
            {locked && <p className="hint">Hot since the site visit</p>}
          </div>
        </fieldset>

        <fieldset className={s.fieldset}>
          <legend className={s.legend}>Requirements</legend>
          <div className={`field ${s.full}`}>
            <span className="lbl" id="type-lbl">
              Looking for <span className="opt">(optional)</span>
            </span>
            <div className="chips" role="radiogroup" aria-labelledby="type-lbl">
              {PROPERTY_TYPES.map((t) => (
                <label key={t}>
                  <input type="radio" name="propertyType" value={t} {...clearable("propertyType", t)} />
                  {PROPERTY_TYPE_LABEL[t]}
                </label>
              ))}
            </div>
          </div>
          <div className="field">
            <label htmlFor="size">
              Size <span className="opt">(optional)</span>
            </label>
            <div className={s.size}>
              <input
                id="size"
                inputMode="decimal"
                placeholder="120"
                maxLength={6}
                autoComplete="off"
                value={v.sizeValue}
                onChange={(e) => set("sizeValue", e.target.value, "size")}
                onBlur={() => v.sizeValue && check("size")}
                {...a("size")}
              />
              <select id="unit" aria-label="Size unit" value={v.sizeUnit} onChange={(e) => set("sizeUnit", e.target.value)}>
                {SIZE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {SIZE_UNIT_LABEL[u]}
                  </option>
                ))}
              </select>
            </div>
            <FieldError id="size" message={errors.size} />
          </div>
          <div className="field">
            <span className="lbl" id="purpose-lbl">
              Purpose <span className="opt">(optional)</span>
            </span>
            <div className="chips" role="radiogroup" aria-labelledby="purpose-lbl">
              {PURPOSES.map((p) => (
                <label key={p}>
                  <input type="radio" name="purpose" value={p} {...clearable("purpose", p)} />
                  {PURPOSE_LABEL[p]}
                </label>
              ))}
            </div>
          </div>
          <div className={`field ${s.full}`}>
            <span className="lbl" id="budget-lbl">
              Budget <span className="opt">(optional)</span>
            </span>
            <div className={s.money} role="group" aria-labelledby="budget-lbl">
              {(["budgetMinLakh", "budgetMaxLakh"] as const).map((k, i) => (
                <BudgetBox
                  key={k}
                  id={i ? "max" : "min"}
                  label={i ? "Maximum, in lakh" : "Minimum, in lakh"}
                  placeholder={i ? "120" : "80"}
                  value={v[k]}
                  invalid={!!errors.budget}
                  onChange={(x) => set(k, x, "budget")}
                  onBlur={() => check("budget")}
                  between={!i}
                />
              ))}
            </div>
            {budget && (
              <p className={s.readout} aria-live="polite">
                {budget}
              </p>
            )}
            <p className="hint">In lakh rupees. 100 lakh is 1 crore.</p>
            <FieldError id="budget" message={errors.budget} />
          </div>
          <div className={`field ${s.full}`}>
            <label htmlFor="more">
              Other requirements <span className="opt">(optional)</span>
            </label>
            <textarea id="more" maxLength={300} placeholder="e.g. corner plot, east facing, near the main road" value={v.otherRequirements} onChange={(e) => set("otherRequirements", e.target.value)} />
          </div>
        </fieldset>

        <div className={s.bar}>
          <span className={s.status}>{dirty ? "Unsaved changes" : "Nothing changed yet"}</span>
          <div className={s.barBtns}>
            <Link className="btn" href={back.href}>
              Cancel
            </Link>
            <button className="btn primary" disabled={saving}>
              {saving ? (
                <>
                  <span className={s.spin} aria-hidden />
                  Saving
                </>
              ) : lead ? (
                "Save changes"
              ) : (
                "Save lead"
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

function BudgetBox({ id, label, placeholder, value, invalid, onChange, onBlur, between }: { id: string; label: string; placeholder: string; value: string; invalid: boolean; onChange: (v: string) => void; onBlur: () => void; between: boolean }) {
  return (
    <>
      <div className={s.suffix}>
        <input id={id} inputMode="decimal" placeholder={placeholder} maxLength={6} autoComplete="off" aria-label={label} aria-describedby="budget-err" aria-invalid={invalid} value={value} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} />
        <i aria-hidden>lakh</i>
      </div>
      {between && <span aria-hidden>to</span>}
    </>
  );
}
