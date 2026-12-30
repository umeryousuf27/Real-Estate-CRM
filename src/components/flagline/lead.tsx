import Link from "next/link";
import { TEMPERATURE_LABEL, type Temperature } from "@/server/domain/types";
import { FlagIcon, LockIcon, WhatsAppIcon } from "./icons";

/** Temperature is always a flag plus its word, in the temperature colour (Tape Colour Rule). */
export function TempMark({ temperature, size = 18, locked = false }: { temperature: Temperature; size?: number; locked?: boolean }) {
  return (
    <span className={`temp ${temperature}`}>
      <FlagIcon temperature={temperature} size={size} />
      {TEMPERATURE_LABEL[temperature]}
      {locked && <LockIcon />}
    </span>
  );
}

export function ProjectTag({ name }: { name: string }) {
  return <span className="tag">{name}</span>;
}

export interface LeadLike {
  id: string;
  name: string;
  projectName: string;
  temperature: Temperature;
  qualified: boolean;
  visited: boolean;
}

/** The lead row's signature: name + temperature, then project, qualification and visit. Every lead, every screen. */
export function LeadSummary({ lead, link = true, extra }: { lead: LeadLike; link?: boolean; extra?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {link ? (
          <Link className="lname" href={`/leads/${lead.id}`}>
            <strong className="font-semibold">{lead.name}</strong>
          </Link>
        ) : (
          <strong className="font-semibold">{lead.name}</strong>
        )}
        <TempMark temperature={lead.temperature} />
      </div>
      <div className="meta mt-0.5">
        <ProjectTag name={lead.projectName} />
        <span>{lead.qualified ? "Qualified" : "Non-qualified"}</span>
        {lead.visited && <span>Visit done</span>}
        {extra}
      </div>
    </div>
  );
}

export function whatsappHref(phoneIntl: string, name: string, project: string) {
  const text = `Assalam o Alaikum ${name}, this is Provia Properties about ${project}.`;
  return `https://wa.me/${phoneIntl}?text=${encodeURIComponent(text)}`;
}

/** Opens a WhatsApp chat with the lead. Filled when the follow-up is overdue (Ink Overdue Rule). */
export function WhatsAppButton({ lead, urgent = false, className = "" }: { lead: { name: string; phoneIntl: string; projectName: string }; urgent?: boolean; className?: string }) {
  return (
    <a className={`btn icon wa${urgent ? " primary" : ""} ${className}`} target="_blank" rel="noopener" href={whatsappHref(lead.phoneIntl, lead.name, lead.projectName)} aria-label={`WhatsApp ${lead.name}`} title={`WhatsApp ${lead.name}`}>
      <WhatsAppIcon size={22} />
    </a>
  );
}

export function CallButton({ lead, className = "" }: { lead: { name: string; phoneIntl: string }; className?: string }) {
  return (
    <a className={`btn ${className}`} href={`tel:+${lead.phoneIntl}`} aria-label={`Call ${lead.name}`}>
      Call
    </a>
  );
}
