"use client";
import { useEffect, useState } from "react";
import { withViewTransition } from "./motion";

/** Light/Dark switch. The choice is a cookie so the server renders the right theme on the next visit. */
export function ThemeToggle({ className = "btn" }: { className?: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    setDark(t ? t === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches);
  }, []);
  const toggle = () => {
    const next = dark ? "light" : "dark";
    withViewTransition(() => {
      document.documentElement.dataset.theme = next;
      setDark(!dark);
    });
    document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`;
  };
  return (
    <button type="button" className={className} onClick={toggle} aria-label={`Switch to ${dark ? "light" : "dark"} theme`}>
      {dark ? "Light" : "Dark"}
    </button>
  );
}
