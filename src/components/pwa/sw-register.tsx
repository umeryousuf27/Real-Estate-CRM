"use client";
import { useEffect } from "react";

// Registers the app-shell service worker. Production only, so `next dev` and the e2e run are untouched.
export function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((e) => console.error("SW registration failed", e));
  }, []);
  return null;
}
