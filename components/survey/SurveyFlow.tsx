"use client";

import { useEffect, useRef, useState } from "react";
import { SURVEY_OPTIONS } from "@/lib/survey/options";
import { SHARE_INVITE, SHARE_BUTTON, shareGmail } from "@/lib/survey/share";
import { Turnstile, type TurnstileHandle } from "../Turnstile";
import { getOrigin } from "./VisitPing";

type Step = "pick" | "details" | "done";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAVE_KEY = "sv-state";

/** Each konz shows a tiny product screen instead of an icon, in the site's
 *  ProductUI language: dark panels, grey text bars, one accent colour that
 *  carries the point (a file going through, a total in ₪, a new subscriber
 *  joining, an answer being written, a page with its button, a booked day). */
const B = "#3b3f45"; // text bar
const B2 = "#2a2d31"; // quiet block
const PANEL = "#1a1b1d";
const EDGE = "#2c2f33";

const MINI: Record<string, { acc: string; art: React.ReactNode }> = {
  files: {
    acc: "#5AB8F0",
    art: (
      <>
        <rect x="10" y="13" width="21" height="27" rx="3.5" fill={B2} />
        <path d="M24.5 13 31 19.5h-6.5z" fill="#454a52" />
        <rect x="14.5" y="25" width="11" height="2.4" rx="1.2" fill={B} />
        <rect x="14.5" y="30" width="7" height="2.4" rx="1.2" fill={B} />
        <rect x="38" y="20" width="38" height="4.5" rx="2.25" fill={B2} />
        <rect x="38" y="20" width="27" height="4.5" rx="2.25" fill="#5AB8F0" />
        <rect x="38" y="30" width="24" height="2.4" rx="1.2" fill={B} />
        <rect x="38" y="35" width="15" height="2.4" rx="1.2" fill={B} />
        <circle cx="70" cy="46" r="8" fill="#16212c" stroke="#5AB8F0" strokeOpacity=".5" />
        <path d="M66.2 46.4a5.4 5.4 0 0 1 7.6 0M68.1 48.6a2.6 2.6 0 0 1 3.8 0" stroke="#5AB8F0" strokeWidth="1.3" strokeLinecap="round" fill="none" />
        <path d="m65.8 41.8 8.4 8.4" stroke="#e8eaed" strokeWidth="1.3" strokeLinecap="round" />
      </>
    ),
  },
  quotes: {
    acc: "#F5B946",
    art: (
      <>
        <rect x="13" y="7" width="62" height="50" rx="5" fill={PANEL} stroke={EDGE} />
        <rect x="19" y="13" width="20" height="3.2" rx="1.6" fill="#F5B946" />
        <rect x="59" y="13" width="10" height="3.2" rx="1.6" fill={B2} />
        <rect x="19" y="22.5" width="26" height="2.4" rx="1.2" fill={B} />
        <rect x="59" y="22.5" width="10" height="2.4" rx="1.2" fill="#4c5058" />
        <rect x="19" y="28.5" width="21" height="2.4" rx="1.2" fill={B} />
        <rect x="61" y="28.5" width="8" height="2.4" rx="1.2" fill="#4c5058" />
        <rect x="19" y="34.5" width="24" height="2.4" rx="1.2" fill={B} />
        <rect x="60" y="34.5" width="9" height="2.4" rx="1.2" fill="#4c5058" />
        <path d="M19 41.5h50" stroke={EDGE} />
        <rect x="19" y="46.5" width="11" height="3" rx="1.5" fill={B} />
        <text x="69" y="50.6" direction="ltr" textAnchor="end" fontSize="8" fontWeight="700" fill="#F5B946" fontFamily="system-ui, sans-serif">₪4,800</text>
      </>
    ),
  },
  mailing: {
    acc: "#F2709C",
    art: (
      <>
        <circle cx="19" cy="13" r="4" fill={B2} />
        <rect x="27" y="11.8" width="30" height="2.6" rx="1.3" fill={B} />
        <circle cx="19" cy="26" r="4" fill={B2} />
        <rect x="27" y="24.8" width="24" height="2.6" rx="1.3" fill={B} />
        <rect x="9" y="36" width="70" height="17" rx="8.5" fill="#F2709C" fillOpacity=".14" stroke="#F2709C" strokeOpacity=".55" />
        <circle cx="19" cy="44.5" r="4.2" fill="#F2709C" />
        <rect x="27" y="43.2" width="27" height="2.6" rx="1.3" fill="#f6c2d4" />
        <circle cx="70" cy="44.5" r="4.6" fill="#F2709C" />
        <path d="M70 42.2v4.6M67.7 44.5h4.6" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
      </>
    ),
  },
  secretary: {
    acc: "#A78BFA",
    art: (
      <>
        <rect x="9" y="8" width="42" height="13" rx="6.5" fill={B2} />
        <rect x="15" y="13.3" width="28" height="2.4" rx="1.2" fill="#4c5058" />
        <rect x="31" y="25" width="48" height="16" rx="8" fill="#A78BFA" />
        <rect x="37" y="29.6" width="30" height="2.4" rx="1.2" fill="#fff" fillOpacity=".9" />
        <rect x="37" y="34.2" width="19" height="2.4" rx="1.2" fill="#fff" fillOpacity=".6" />
        <path d="M23.5 29l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="#A78BFA" />
        <rect x="9" y="45" width="22" height="10" rx="5" fill={B2} />
        <circle cx="15" cy="50" r="1.4" fill="#7d828b" />
        <circle cx="20" cy="50" r="1.4" fill="#7d828b" />
        <circle cx="25" cy="50" r="1.4" fill="#7d828b" />
      </>
    ),
  },
  landing: {
    acc: "#3DD6C0",
    art: (
      <>
        <rect x="7" y="7" width="74" height="50" rx="5" fill={PANEL} stroke={EDGE} />
        <path d="M7 15.5h74" stroke={EDGE} />
        <circle cx="13" cy="11.3" r="1.5" fill="#44484f" />
        <circle cx="18" cy="11.3" r="1.5" fill="#44484f" />
        <circle cx="23" cy="11.3" r="1.5" fill="#44484f" />
        <rect x="33" y="9.3" width="40" height="4" rx="2" fill={B2} />
        <rect x="13" y="22" width="30" height="4" rx="2" fill="#e9ebe6" />
        <rect x="13" y="29.5" width="23" height="2.4" rx="1.2" fill={B} />
        <rect x="13" y="34" width="27" height="2.4" rx="1.2" fill={B} />
        <rect x="13" y="41" width="18" height="7.5" rx="3.75" fill="#3DD6C0" />
        <rect x="50" y="21" width="25" height="30" rx="3.5" fill="#3DD6C0" fillOpacity=".16" />
        <path d="m52.5 48 7-8.5 5 5.5 3.5-3 5 6z" fill="#3DD6C0" fillOpacity=".75" />
        <circle cx="68" cy="28" r="2.6" fill="#3DD6C0" />
      </>
    ),
  },
  appointments: {
    acc: "#A5D145",
    art: (
      <>
        <rect x="9" y="7" width="70" height="50" rx="5" fill={PANEL} stroke={EDGE} />
        <rect x="15" y="12.5" width="18" height="3.2" rx="1.6" fill="#e9ebe6" />
        <rect x="49" y="10.5" width="24" height="7.5" rx="3.75" fill="#A5D145" fillOpacity=".16" />
        <circle cx="54" cy="14.25" r="1.9" fill="#A5D145" />
        <rect x="58" y="13.1" width="11" height="2.3" rx="1.15" fill="#A5D145" />
        {[0, 1, 2].map((r) =>
          [0, 1, 2, 3, 4, 5].map((c) =>
            r === 1 && c === 3 ? null : (
              <rect key={`${r}${c}`} x={15 + c * 10} y={23 + r * 10.5} width="7.5" height="7.5" rx="2" fill={B2} />
            )
          )
        )}
        <rect x="44" y="32.5" width="8.5" height="8.5" rx="2.2" fill="#A5D145" />
        <path d="m45.9 36.8 1.6 1.6 3-3.2" stroke="#10200a" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </>
    ),
  },
  other: {
    acc: "#FFD21A",
    art: (
      <>
        <rect x="9" y="7" width="70" height="50" rx="7" fill="none" stroke="#4a4e55" strokeDasharray="3 3" />
        <circle cx="44" cy="32" r="10" fill="#FFD21A" fillOpacity=".12" stroke="#FFD21A" strokeOpacity=".6" />
        <path d="M44 27v10M39 32h10" stroke="#FFD21A" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M64.5 13.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" fill="#FFD21A" />
        <circle cx="22" cy="47" r="1.3" fill="#FFD21A" />
      </>
    ),
  },
};

function Tile({ id }: { id: string }) {
  const m = MINI[id];
  return (
    <span className="sv-tile" style={{ ["--acc" as string]: m.acc }} aria-hidden="true">
      <svg viewBox="0 0 88 64">{m.art}</svg>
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
