"use client";

import { useEffect, useRef, useState } from "react";
import { SURVEY_OPTIONS } from "@/lib/survey/options";
import { SHARE_INVITE, SHARE_BUTTON, shareGmail } from "@/lib/survey/share";
import { Turnstile, type TurnstileHandle } from "../Turnstile";
import { getOrigin } from "./VisitPing";

type Step = "pick" | "details" | "done";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAVE_KEY = "sv-state";

/** Each konz gets its own small drawing, not a stock glyph: a gradient
 *  sphere in the konz's colour with a white line drawing that tells its story
 *  (a paper plane with a dashed trail, a receipt with ₪, a funnel catching
 *  people, a headset, a click on a page, a booked day, a magic wand). */
type Ic = { c1: string; c2: string; ink?: string; art: React.ReactNode };
const ICONS: Record<string, Ic> = {
  files: {
    c1: "#5CCBFF",
    c2: "#1F6FE5",
    art: (
      <>
        <path d="M20.5 3.5 3.8 10.2l6.4 2.6 2.6 6.4z" fill="currentColor" fillOpacity=".22" />
        <path d="M20.5 3.5 10.2 12.8" />
        <path d="M2.5 21.5c2-.7 3.6-2.1 4.8-4.2" strokeDasharray="1.4 2.4" strokeWidth="1.8" />
      </>
    ),
  },
  quotes: {
    c1: "#FFD36B",
    c2: "#EE8414",
    art: (
      <>
        <path d="M6 3h12v17.5l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3z" fill="currentColor" fillOpacity=".2" />
        <path d="M8.6 13.2V7.2h3.2a1.6 1.6 0 0 1 1.6 1.6v2.2M15.4 7.2v6h-3.2a1.6 1.6 0 0 1-1.6-1.6V9.4" strokeWidth="1.5" />
        <path d="M9 16.2h6" />
      </>
    ),
  },
  mailing: {
    c1: "#FF8DB5",
    c2: "#D42F6A",
    art: (
      <>
        <path d="M3.5 9h17l-6.3 6.6v4.6l-4.4 1.6v-6.2z" fill="currentColor" fillOpacity=".22" />
        <circle cx="7" cy="4.2" r="1.3" fill="currentColor" stroke="none" />
        <circle cx="12" cy="3.4" r="1.3" fill="currentColor" stroke="none" />
        <circle cx="17" cy="4.2" r="1.3" fill="currentColor" stroke="none" />
      </>
    ),
  },
  secretary: {
    c1: "#C2A8FF",
    c2: "#6A45E6",
    art: (
      <>
        <path d="M4.5 13.5v-2a7.5 7.5 0 0 1 15 0v2" />
        <rect x="3.5" y="12.5" width="3.6" height="6" rx="1.6" fill="currentColor" fillOpacity=".22" />
        <rect x="16.9" y="12.5" width="3.6" height="6" rx="1.6" fill="currentColor" fillOpacity=".22" />
        <path d="M19.2 18.5c0 1.6-1.6 2.6-4.2 2.6h-1.5" />
        <path d="M12 6.8l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z" fill="currentColor" stroke="none" />
      </>
    ),
  },
  landing: {
    c1: "#5AEBD0",
    c2: "#0E9483",
    art: (
      <>
        <rect x="3" y="4" width="18" height="13.5" rx="2.6" fill="currentColor" fillOpacity=".2" />
        <path d="M3 8.2h18" />
        <path d="M6 12h5M6 14.4h3" strokeWidth="1.4" />
        <path d="m13.6 11.6 6.6 2.6-2.9 1.1-1.1 2.9z" fill="currentColor" />
      </>
    ),
  },
  appointments: {
    c1: "#C4EE62",
    c2: "#4E9A22",
    art: (
      <>
        <rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="currentColor" fillOpacity=".2" />
        <path d="M3.5 9.6h17M8 3v4M16 3v4" />
        <path d="m9 15.2 2 2 4-4.2" strokeWidth="1.9" />
      </>
    ),
  },
  other: {
    c1: "#4A4A4A",
    c2: "#1C1C1C",
    ink: "#FFD21A",
    art: (
      <>
        <path d="M4 20 14.2 9.8" strokeWidth="2.2" />
        <path d="M17 3.2l1.1 2.7 2.7 1.1-2.7 1.1L17 10.8l-1.1-2.7-2.7-1.1 2.7-1.1z" fill="currentColor" stroke="none" />
        <circle cx="8" cy="5.5" r="1" fill="currentColor" stroke="none" />
        <circle cx="19.5" cy="15" r="1" fill="currentColor" stroke="none" />
      </>
    ),
  },
};

function Tile({ id }: { id: string }) {
  const ic = ICONS[id];
  return (
    <span
      className="sv-tile"
      style={{ background: `linear-gradient(145deg, ${ic.c1}, ${ic.c2})`, color: ic.ink ?? "#fff", ["--glow" as string]: ic.c2 }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {ic.art}
      </svg>
    </span>
  );
}

const Arrow = () => (
  <svg className="sv-arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
);

export function SurveyFlow() {
  const [step, setStep] = useState<Step>("pick");
  const [choice, setChoice] = useState<string | null>(null);
  const [otherOpen, setOtherOpen] = useState(false);
  const [other, setOther] = useState("");
  const [answerId, setAnswerId] = useState<string | null>(null);
  const [nudge, setNudge] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [hasMsg, setHasMsg] = useState(false);
  const [message, setMessage] = useState("");
  const [hp, setHp] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const captcha = useRef<TurnstileHandle | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const box = useRef<HTMLDivElement>(null);
  const otherRef = useRef<HTMLTextAreaElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  // A refresh should not lose the answer.
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(SAVE_KEY) || "null");
      if (s?.done) {
        setStep("done");
        if (typeof s.shareUrl === "string") setShareUrl(s.shareUrl);
      }
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(SAVE_KEY, JSON.stringify({ done: step === "done", shareUrl }));
    } catch {}
  }, [step, shareUrl]);

  // After sending, the page shows only the thank-you: the rest is hidden.
  useEffect(() => {
    const root = document.documentElement;
    if (step === "done") root.dataset.svDone = "1";
    else delete root.dataset.svDone;
    return () => {
      delete root.dataset.svDone;
    };
  }, [step]);

  function toTop() {
    box.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function goDetails(id: string, otherText = "") {
    setChoice(id);
    setNudge(null);
    setStep("details");
    toTop();
    setTimeout(() => emailRef.current?.focus({ preventScroll: true }), 450);
    // Saved now, so the choice still counts even if the details never come.
    try {
      const res = await fetch("/api/survey/choice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choices: [id], other: otherText, ...getOrigin() }),
      });
      const data = await res.json();
      setAnswerId(data?.id ?? null);
    } catch {}
  }

  function pick(id: string) {
    if (id === "other") {
      setOtherOpen(true);
      setTimeout(() => otherRef.current?.focus(), 60);
      return;
    }
    goDetails(id);
  }

  function continueOther() {
    if (!other.trim()) {
      setNudge("ספרו לנו בכמה מילים איזה קונץ הייתם רוצים");
      otherRef.current?.focus();
      return;
    }
    goDetails("other", other.trim());
  }

  const emailOk = EMAIL_RE.test(email.trim());

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !choice) return;
    if (!emailOk) {
      setError(email.trim() ? "כתובת האימייל לא נראית תקינה" : "נא למלא כתובת אימייל");
      emailRef.current?.focus();
      return;
    }
    if (!consent) {
      setError("כדי להשתתף צריך לסמן את תיבת האישור");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/survey/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answerId: answerId ?? undefined,
          choices: [choice],
          other: choice === "other" ? other : "",
          email,
          name,
          phone,
          message: hasMsg ? message : "",
          consent: true,
          turnstileToken: token ?? undefined,
          hp,
          ...getOrigin(),
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error || "משהו השתבש. נסו שוב בעוד רגע.");
        captcha.current?.reset();
        return;
      }
      if (typeof data.shareUrl === "string") setShareUrl(data.shareUrl);
      setStep("done");
      window.scrollTo({ top: 0 });
    } catch {
      setError("אין חיבור כרגע. נסו שוב בעוד רגע.");
    } finally {
      setBusy(false);
    }
  }

  const picked = SURVEY_OPTIONS.find((o) => o.id === choice);

  return (
    <>
    {step === "pick" && <h3 className="sv-h3">דוגמאות לקונצים (שבהחלט אפשר גם להזמין מהם):</h3>}
    <div ref={box} className={step === "done" ? "sv-box is-done" : step === "details" ? "sv-box is-form" : "sv-box"}>
      {step === "pick" && (
        <div className="sv-pane" key="pick">

          <div className="sv-opts">
            {SURVEY_OPTIONS.map((o) =>
              o.id === "other" && otherOpen ? (
                <div key={o.id} className="sv-opt is-other open">
                  <div className="sv-opt-row">
                    <Tile id={o.id} />
                    <label htmlFor="sv-other" className="sv-opt-t">
                      איזה קונץ היית רוצה?
                    </label>
                  </div>
                  <textarea
                    id="sv-other"
                    ref={otherRef}
                    value={other}
                    maxLength={500}
                    rows={3}
                    onChange={(e) => {
                      setOther(e.target.value);
                      setNudge(null);
                    }}
                    placeholder="כמה מילים על מה שהיית רוצה שיקרה לבד…"
                  />
                  {nudge && (
                    <p className="sv-err" role="alert">
                      {nudge}
                    </p>
                  )}
                  <div className="sv-row-end">
                    <button type="button" className="sv-cta" onClick={continueOther}>
                      המשך <Arrow />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  key={o.id}
                  type="button"
                  className={`sv-opt ${o.id === "other" ? "is-other" : ""}`}
                  onClick={() => pick(o.id)}
                >
                  <Tile id={o.id} />
                  <span className="sv-opt-t">
                    {o.lead && <b>{o.lead} </b>}
                    {o.text}
                  </span>
                  <Arrow />
                </button>
              )
            )}
          </div>
        </div>
      )}

      {step === "details" && picked && (
        <form className="sv-pane" key="details" onSubmit={submit} noValidate>
          <div className="sv-picked">
            <Tile id={picked.id} />
            <div className="sv-picked-t">
              <small>הבחירה שלך</small>
              <span>{picked.id === "other" ? other : picked.text}</span>
            </div>
            <button
              type="button"
              className="sv-ghost"
              onClick={() => {
                setStep("pick");
                setError(null);
                toTop();
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
              הקודם
            </button>
          </div>

          <h2 className="sv-h2">איך ליצור קשר במידה והזכייה תהיה שלך?</h2>

          <div className="sv-fields">
            <label className="sv-field">
              <span>אימייל</span>
              <input
                ref={emailRef}
                type="email"
                inputMode="email"
                autoComplete="email"
                dir="ltr"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder="name@example.com"
              />
            </label>
            <label className="sv-field">
              <span>שם</span>
              <input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
            </label>
            <label className="sv-field">
              <span>טלפון</span>
              <input type="tel" inputMode="tel" autoComplete="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
            </label>
          </div>

          {hasMsg ? (
            <label className="sv-field wide sv-msg">
              <span>ההודעה שלך</span>
              <textarea rows={3} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} autoFocus />
            </label>
          ) : (
            <button type="button" className="sv-chip-btn" onClick={() => setHasMsg(true)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              יש לי משהו להגיד
            </button>
          )}

          <label className="sv-consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => {
                setConsent(e.target.checked);
                setError(null);
              }}
            />
            <span className="sv-box-ic" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
            </span>
            <span>אני מאשר/ת לקבל מסוונלי טיפים ועדכונים במייל</span>
          </label>

          {/* Honeypot: invisible to people, irresistible to bots. */}
          <input className="sv-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} />

          <Turnstile locale="he" onToken={setToken} onReady={(h) => (captcha.current = h)} />

          {error && (
            <p className="sv-err" role="alert">
              {error}
            </p>
          )}

          <div className="sv-submit-row">
          <button type="submit" className="sv-cta sv-submit" disabled={busy}>
            {busy ? "שולחים…" : "שליחה"} {!busy && <Arrow />}
          </button>
          </div>
        </form>
      )}

      {step === "done" && (
        <div className="sv-pane sv-done" key="done">
          <div className="sv-done-ic" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          </div>
          <h2 className="sv-h2">קיבלנו את הבחירה שלך</h2>
          <p>אישור נשלח אליך למייל. בעזרת ה&apos; נעדכן הלאה.</p>
          {shareUrl && (
            <div className="sv-share">
              <p>{SHARE_INVITE}</p>
              <div className="sv-share-link" dir="ltr">
                <span>{shareUrl}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(shareUrl).then(
                      () => {
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      },
                      () => {}
                    );
                  }}
                >
                  {copied ? "הועתק ✓" : "העתקה"}
                </button>
              </div>
              <a href={shareGmail(shareUrl)} target="_blank" rel="noopener" className="sv-cta">
                <img src="/brand/survey-gmail-3d.webp" alt="" className="sv-gmail" aria-hidden="true" />
                {SHARE_BUTTON}
              </a>
            </div>
          )}
          <div className="sv-done-more">
            <span>בינתיים, אפשר להכיר אותנו קצת יותר</span>
            <a href="/he/services" className="sv-white">
              מה עוד אנחנו בונים? <Arrow />
            </a>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
