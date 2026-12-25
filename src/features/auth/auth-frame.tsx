import { BrandFlag, Pin } from "@/components/flagline/icons";
import { ThemeToggle } from "@/components/flagline/theme-toggle";
import styles from "./auth.module.css";

const SAMPLE = [
  ["New", 18],
  ["Contacted", 24],
  ["Interested", 15],
  ["Visit scheduled", 9],
  ["Negotiation", 4],
  ["Closed", 6],
] as const;

/** The signed-out page: the form panel on the left, and on wide screens the pipeline tape on the right. */
export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.page}>
      <section className={styles.side}>
        <div className={styles.top}>
          <div className={styles.brand}>
            <BrandFlag />
            PRUVIA
          </div>
          <ThemeToggle />
        </div>
        {children}
        <p className={styles.foot}>Joining an agency that already uses Pruvia? Ask its owner to add you.</p>
      </section>

      <section className={styles.world} aria-labelledby="world-title">
        <div>
          <h2 id="world-title">Every lead, from first message to booking</h2>
          <p>One pipeline for the leads your agency gets from Meta ads and WhatsApp, with follow-ups and site visits that don&apos;t get missed.</p>
        </div>
        <div className={styles.tape} role="img" aria-label={`Sample pipeline: ${SAMPLE.map(([l, n]) => `${l} ${n}`).join(", ")}`}>
          {SAMPLE.map(([label, n]) => (
            <div key={label} className={`${styles.tick} ${label === "Visit scheduled" ? styles.on : ""}`}>
              <b>{n}</b>
              <i className="tape-strip" />
              <small>{label}</small>
            </div>
          ))}
          <span className={styles.pin}>
            <Pin />
          </span>
          <p className={`note ${styles.sample}`}>Sample numbers</p>
        </div>
      </section>
    </div>
  );
}
