"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type FormShot = { src: string; cap: string; sub: string };

/**
 * Real forms we built, several at a time.
 *
 * A rail that scrolls rather than one slide swapped for another: with five of
 * them, seeing three at once says "we have built a lot of these" in a way that
 * one ever can, and the ones off the edge are what tell you to keep going.
 *
 * Native overflow scrolling rather than a transformed track, because this page
 * is right-to-left and every hand-rolled track gets the sign of its own
 * arithmetic backwards there. The browser already knows which way the rail
 * runs; `scrollIntoView` and a measured `scrollBy` ask it instead of guessing.
 */
export function FormCarousel({
  items,
  prev,
  next,
  hint,
}: {
  items: FormShot[];
  prev: string;
  next: string;
  hint: string;
}) {
  const rail = useRef<HTMLDivElement>(null);
  /** How much of the rail is on screen, and how far along it we are. Several
   *  cards are visible at once, which is why this is a position rather than a
   *  row of per-card dots: with three of five showing, "the current one" is not
   *  a question the rail can answer honestly. */
  const [shown, setShown] = useState(1);
  const [progress, setProgress] = useState(0);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const measure = useCallback(() => {
    const el = rail.current;
    if (!el) return;
    // scrollLeft counts down from zero on a right-to-left rail in some engines
    // and up from zero in others; its distance from the start is the same
    // number either way.
    const travelled = Math.abs(el.scrollLeft);
    const total = el.scrollWidth - el.clientWidth;
    setShown(total > 0 ? el.clientWidth / el.scrollWidth : 1);
    setProgress(total > 0 ? Math.min(1, travelled / total) : 0);
    // A pixel of slack: sub-pixel layout means the ends rarely land exactly.
    setAtStart(travelled <= 1);
    setAtEnd(travelled >= total - 1);
  }, []);

  useEffect(() => {
    measure();
    const el = rail.current;
    if (!el) return;
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [measure]);

  /** A page is most of a screenful, so a click always leaves one card of
   *  context rather than jumping to a wholly new set. */
  const page = useCallback((dir: 1 | -1) => {
    const el = rail.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl";
    const step = el.clientWidth * 0.8 * dir * (rtl ? -1 : 1);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: step, behavior: still ? "auto" : "smooth" });
  }, []);

  return (
    <div
      className="fcar"
      role="group"
      aria-roledescription="carousel"
      onKeyDown={(e) => {
        // The page reads right to left, so the left arrow moves forward.
        if (e.key === "ArrowLeft") { e.preventDefault(); page(1); }
        else if (e.key === "ArrowRight") { e.preventDefault(); page(-1); }
      }}
    >
      <div className="fcar-stage">
        <div className="fcar-rail" ref={rail} onScroll={measure} tabIndex={0}>
          {items.map((it) => (
            <figure className="fcar-card" key={it.src}>
              {/* Caption above, the same way round as the CRM gallery. */}
              <figcaption>
                <span className="shot-c">{it.cap}</span>
                <span className="shot-s">{it.sub}</span>
              </figcaption>
              <img src={it.src} alt={it.cap} loading="lazy" decoding="async" />
            </figure>
          ))}
        </div>

        {/* Over the rail's edges on a wide screen, under it on a narrow one. */}
        <button
          type="button"
          className="fcar-nav is-prev"
          onClick={() => page(-1)}
          aria-label={prev}
          disabled={atStart}
        >
          <Chevron dir="prev" />
        </button>
        <button
          type="button"
          className="fcar-nav is-next"
          onClick={() => page(1)}
          aria-label={next}
          disabled={atEnd}
        >
          <Chevron dir="next" />
        </button>
      </div>

      <div className="fcar-foot">
        {/* Where we are along the rail. The thumb is as wide a share of the
            track as the rail is of its own contents, so it also says how much
            is left — which a row of dots cannot. */}
        <div className="fcar-bar" aria-hidden="true">
          <span
            className="fcar-bar-thumb"
            style={{
              width: `${Math.max(12, shown * 100)}%`,
              insetInlineStart: `${progress * (100 - Math.max(12, shown * 100))}%`,
            }}
          />
        </div>
        <span className="fcar-hint">{hint}</span>
      </div>
    </div>
  );
}

/** Points the way it moves: forward is leftwards on a right-to-left page. */
function Chevron({ dir }: { dir: "prev" | "next" }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={dir === "next" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
    </svg>
  );
}
