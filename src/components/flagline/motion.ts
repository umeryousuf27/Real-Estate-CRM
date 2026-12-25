"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export const EASE = "cubic-bezier(.16,1,.3,1)";

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(m.matches);
    const on = () => setReduce(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return reduce;
}

/** A count that rolls to its new value (320ms, ease-out), set outright on first paint and under reduced motion. */
export function useCountRoll(value: number) {
  const [shown, setShown] = useState(value);
  const first = useRef(true);
  const from = useRef(value);
  useEffect(() => {
    if (first.current || prefersReducedMotion()) {
      first.current = false;
      from.current = value;
      setShown(value);
      return;
    }
    const start = from.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.max(0, Math.min((t - t0) / 320, 1));
      setShown(Math.round(start + (value - start) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown;
}

/**
 * FLIP: call `capture()` before a change; after React re-renders, elements with the same data-flip key
 * glide from where they were. A moving element is raised above its neighbours.
 */
export function useFlip<T extends HTMLElement>() {
  const root = useRef<T>(null);
  const before = useRef<Map<string, DOMRect> | null>(null);
  const capture = useCallback(() => {
    if (!root.current) return;
    before.current = new Map([...root.current.querySelectorAll<HTMLElement>("[data-flip]")].map((el) => [el.dataset.flip!, el.getBoundingClientRect()]));
  }, []);
  useLayoutEffect(() => {
    const prev = before.current;
    if (!prev || !root.current) return;
    before.current = null;
    if (prefersReducedMotion()) return;
    for (const el of root.current.querySelectorAll<HTMLElement>("[data-flip]")) {
      const r = prev.get(el.dataset.flip!);
      if (!r) continue;
      const n = el.getBoundingClientRect();
      const dx = r.left - n.left;
      const dy = r.top - n.top;
      if (!dx && !dy) continue;
      if (dx) {
        el.style.position = "relative";
        el.style.zIndex = "1";
      }
      el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 340, easing: EASE }).onfinish = () => {
        el.style.position = "";
        el.style.zIndex = "";
      };
    }
  });
  return { ref: root, capture };
}

/** Animate a removal: a copy fades out on top while the real list closes the gap. */
export function ghostOut(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const ghost = el.cloneNode(true) as HTMLElement;
  ghost.inert = true;
  ghost.setAttribute("aria-hidden", "true");
  ghost.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;margin:0;z-index:40;pointer-events:none;background:var(--surface)`;
  document.body.append(ghost);
  const reduce = prefersReducedMotion();
  ghost.animate(reduce ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(16px)" }], {
    duration: reduce ? 120 : 200,
    easing: "ease-out",
    fill: "forwards",
  }).onfinish = () => ghost.remove();
}

/** Run a DOM change inside a View Transition crossfade where supported (skipped under reduced motion). */
export function withViewTransition(fn: () => void) {
  const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (d.startViewTransition && !prefersReducedMotion()) d.startViewTransition(fn);
  else fn();
}
