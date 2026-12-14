"use client";

import { useEffect, useRef, useState } from "react";
import { SURVEY_OPTIONS } from "@/lib/survey/options";
import { SHARE_INVITE, SHARE_BUTTON, shareGmail } from "@/lib/survey/share";
import { Turnstile, type TurnstileHandle } from "../Turnstile";
import { getOrigin } from "./VisitPing";

type Step = "pick" | "details" | "done";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAVE_KEY = "sv-state";

/** Each konz gets a tinted tile with a two-tone icon: a soft layer of its
 *  colour behind a solid one, and white detail on top. */
const ICONS: Record<string, { color: string; art: React.ReactNode }> = {
  files: {
    color: "#5AB8F0",
    art: (
      <>
        <path opacity=".4" d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" />
        <path d="M3 10h18v7.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" />
        <path d="M12 17.2v-4.6m-2.2 2.1 2.2-2.2 2.2 2.2" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  quotes: {
    color: "#F5B946",
    art: (
      <>
        <path opacity=".4" d="M6 2.5h8l4.5 4.5v13a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 20V4A1.5 1.5 0 0 1 6 2.5z" />
        <path d="M14 2.5V7h4.5z" />
        <rect x="7" y="10" width="7" height="1.6" rx=".8" />
        <rect x="7" y="13.2" width="5" height="1.6" rx=".8" />
        <circle cx="16.5" cy="17.5" r="4" />
        <path d="m14.8 17.6 1.2 1.2 2.2-2.4" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  mailing: {
    color: "#F2709C",
    art: (
      <>
        <rect opacity=".4" x="2.5" y="5" width="17" height="13" rx="2" />
        <path d="M2.9 6.3 11 12l8.1-5.7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="18" cy="17" r="4.5" />
        <path d="M18 15v4m-2-2h4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  secretary: {
    color: "#A78BFA",
    art: (
      <>
        <path opacity=".4" d="M4 4.5h12A2.5 2.5 0 0 1 18.5 7v6a2.5 2.5 0 0 1-2.5 2.5H9l-4 3.5v-3.5H4A2.5 2.5 0 0 1 1.5 13V7A2.5 2.5 0 0 1 4 4.5z" />
        <path d="M17.5 8.5 18.6 11l2.4 1.1-2.4 1.1-1.1 2.5-1.1-2.5-2.4-1.1 2.4-1.1z" />
        <circle cx="6" cy="10" r="1.2" />
        <circle cx="10" cy="10" r="1.2" />
      </>
    ),
  },
  landing: {
    color: "#3DD6C0",
    art: (
      <>
        <rect opacity=".4" x="2.5" y="4" width="19" height="16" rx="2.5" />
        <path d="M2.5 6.5A2.5 2.5 0 0 1 5 4h14a2.5 2.5 0 0 1 2.5 2.5V8h-19z" />
        <rect x="5" y="10.5" width="6.5" height="6.5" rx="1.2" />
        <rect x="13.5" y="10.5" width="5.5" height="1.8" rx=".9" />
        <rect x="13.5" y="14" width="4" height="1.8" rx=".9" />
      </>
    ),
  },
  appointments: {
    color: "#A5D145",
    art: (
      <>
        <rect opacity=".4" x="2.5" y="4.5" width="16" height="15" rx="2.5" />
        <path d="M2.5 7a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 18.5 7v2h-16z" />
        <rect x="6" y="2.5" width="1.8" height="4" rx=".9" />
        <rect x="13.2" y="2.5" width="1.8" height="4" rx=".9" />
        <circle cx="17" cy="17" r="5" />
        <path d="M17 14.6V17l1.6 1" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  other: {
    color: "#E7E9E3",
    art: (
      <>
        <path opacity=".35" d="M12 1.5v2M4.6 4.6 6 6m13.4-1.4L18 6M2 12h2m16 0h2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        <path d="M12 5.5a6 6 0 0 0-3.6 10.8c.5.4.8 1 .8 1.6v.6h5.6v-.6c0-.6.3-1.2.8-1.6A6 6 0 0 0 12 5.5z" />
        <rect opacity=".4" x="9.2" y="19.6" width="5.6" height="2" rx="1" />
      </>
    ),
  },
};

function Tile({ id }: { id: string }) {
  const ic = ICONS[id];
  return (
    <span className="sv-tile" style={{ color: ic.color, background: `${ic.color}1A` }} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="currentColor">{ic.art}</svg>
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
    <div ref={box} className={step === "done" ? "sv-box is-done" : "sv-box"}>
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
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3.5 6.5 8.5 6 8.5-6" />
                </svg>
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
