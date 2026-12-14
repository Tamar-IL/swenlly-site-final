"use client";

import { useEffect } from "react";

/** Counts one visit per browser tab session, and flags the first visit of the
 *  day from this browser so the report can show distinct visitors. Only a
 *  number reaches the server — no cookie, no id. */
export function VisitPing() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem("sv-visit")) return;
      sessionStorage.setItem("sv-visit", "1");
      const today = new Date().toISOString().slice(0, 10);
      const first = localStorage.getItem("sv-day") !== today;
      localStorage.setItem("sv-day", today);
      fetch("/api/survey/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ first }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      /* storage blocked — skip counting rather than count twice */
    }
  }, []);
  return null;
}
