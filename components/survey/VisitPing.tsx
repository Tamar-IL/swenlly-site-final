"use client";

import { useEffect } from "react";

export type Origin = { src?: string; ref?: string };

/** Where this visitor came from: ?src=facebook (a campaign link) or
 *  ?ref=abc123 (a participant's private share link). Kept for the tab so it
 *  still counts after the URL changes or the page refreshes. */
export function getOrigin(): Origin {
  try {
    const saved = JSON.parse(sessionStorage.getItem("sv-origin") || "null") as Origin | null;
    if (saved) return saved;
    const q = new URLSearchParams(location.search);
    const src = (q.get("src") || q.get("utm_source") || "").trim().toLowerCase();
    const ref = (q.get("ref") || "").trim().toLowerCase();
    const o: Origin = {};
    if (/^[a-z0-9_-]{1,32}$/.test(src)) o.src = src;
    if (/^[a-z2-9]{6}$/.test(ref)) o.ref = ref;
    sessionStorage.setItem("sv-origin", JSON.stringify(o));
    return o;
  } catch {
    return {};
  }
}

/** Counts one visit per browser tab session, and flags the first visit of the
 *  day from this browser so the report can show distinct visitors. Only a
 *  number and the link's source reach the server — no cookie, no id. */
export function VisitPing() {
  useEffect(() => {
    try {
      const origin = getOrigin();
      if (sessionStorage.getItem("sv-visit")) return;
      sessionStorage.setItem("sv-visit", "1");
      const today = new Date().toISOString().slice(0, 10);
      const first = localStorage.getItem("sv-day") !== today;
      localStorage.setItem("sv-day", today);
      fetch("/api/survey/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ first, ...origin }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      /* storage blocked — skip counting rather than count twice */
    }
  }, []);
  return null;
}
