"use client";

import { useEffect, useRef, useState } from "react";
import { SURVEY_OPTIONS } from "@/lib/survey/options";
import { SHARE_INVITE, SHARE_BUTTON, shareGmail } from "@/lib/survey/share";
import { Turnstile, type TurnstileHandle } from "../Turnstile";
import { getOrigin } from "./VisitPing";

type Step = "pick" | "details" | "done";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAVE_KEY = "sv-state";

/** One small line icon per choice, all in the same ink, so the list reads as
 *  one set and the eye goes to the words. */
const ICON: Record<string, React.ReactNode> = {
  files: <><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M12 10v6M9.5 13.5 12 16l2.5-2.5" /></>,
  quotes: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
  mailing: <><circle cx="9" cy="8" r="3.5" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M19 8v6M16 11h6" /></>,
  secretary: <><path d="M4 5h16v11H9l-5 4z" /><path d="M12 8.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z" /></>,
  landing: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M7 13h6M7 16h4" /></>,
  appointments: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4M9 15.5l2 2 4-4" /></>,
  other: <><path d="M12 5v14M5 12h14" /></>,
};

const Icon = ({ id }: { id: string }) => (
  <span className="sv-ic" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {ICON[id]}
    </svg>
  </span>
);

const Check = () => (
  <span className="sv-check" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  </span>
);

const Progress = ({ n }: { n: number }) => (
  <div className="sv-step">
    <span>
      שלב {n} מתוך 2
    </span>
    <i aria-hidden="true">
      <b style={{ width: `${n * 50}%` }} />
    </i>
  </div>
);

const Arrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
      setNudge("כתבו בכמה מילים מה הייתם רוצים");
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
    <div ref={box} className="sv-flow">
      {step === "pick" && (
        <section className="sv-card sv-pane" key="pick" aria-labelledby="sv-q">
          <Progress n={1} />
          <h2 id="sv-q" className="sv-q">
            מה מכל אלה הכי היה עוזר לך?
          </h2>
          <p className="sv-hint">בוחרים אחת. אם אין כאן מה שחיפשת, אפשר לכתוב בעצמך באפשרות האחרונה.</p>

          <div className="sv-opts" role="radiogroup" aria-labelledby="sv-q">
            {SURVEY_OPTIONS.map((o) =>
              o.id === "other" && otherOpen ? (
                <div key={o.id} className="sv-opt is-open">
                  <label htmlFor="sv-other" className="sv-opt-row">
                    <Icon id="other" />
                    <span>משהו אחר:</span>
                  </label>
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
                    placeholder="מה היית רוצה שיקרה לבד?"
                  />
                  {nudge && (
                    <p className="sv-err" role="alert">
                      {nudge}
                    </p>
                  )}
                  <button type="button" className="sv-btn" onClick={continueOther}>
                    המשך <Arrow />
                  </button>
                </div>
              ) : (
                <button key={o.id} type="button" role="radio" aria-checked={choice === o.id} className={`sv-opt ${choice === o.id ? "is-on" : ""}`} onClick={() => pick(o.id)}>
                  <Icon id={o.id} />
                  <span>
                    {o.id === "other" ? "משהו אחר" : (
                      <>
                        {o.lead && <b>{o.lead} </b>}
                        {o.text}
                      </>
                    )}
                  </span>
                  <Check />
                </button>
              )
            )}
          </div>
        </section>
      )}

      {step === "details" && picked && (
        <form className="sv-card sv-pane" key="details" onSubmit={submit} noValidate>
          <Progress n={2} />
          <h2 className="sv-q">איך נעדכן אותך אם זכית?</h2>
          <p className="sv-hint">
            בחרת: <b>{picked.id === "other" ? other : picked.text}</b>{" "}
            <button
              type="button"
              className="sv-link"
              onClick={() => {
                setStep("pick");
                setError(null);
                toTop();
              }}
            >
              שינוי
            </button>
          </p>

          <div className="sv-fields">
            <label className="sv-field">
              <span>
                אימייל <i aria-hidden="true">*</i>
              </span>
              <input
                ref={emailRef}
                type="email"
                inputMode="email"
                autoComplete="email"
                dir="ltr"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder="name@example.com"
              />
            </label>
            <label className="sv-field">
              <span>
                שם <small>(לא חובה)</small>
              </span>
              <input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
            </label>
            <label className="sv-field">
              <span>
                טלפון <small>(לא חובה)</small>
              </span>
              <input type="tel" inputMode="tel" autoComplete="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
            </label>

            {hasMsg ? (
              <label className="sv-field">
                <span>
                  הערה <small>(לא חובה)</small>
                </span>
                <textarea rows={3} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} autoFocus />
              </label>
            ) : (
              <button type="button" className="sv-link sv-add" onClick={() => setHasMsg(true)}>
                + להוסיף הערה
              </button>
            )}
          </div>

          <label className="sv-consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => {
                setConsent(e.target.checked);
                setError(null);
              }}
            />
            <span>אני מאשר/ת לקבל מסוונלי עדכונים במייל (חובה כדי להשתתף בהגרלה)</span>
          </label>

          {/* Honeypot: invisible to people, irresistible to bots. */}
          <input className="sv-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} />

          <Turnstile locale="he" onToken={setToken} onReady={(h) => (captcha.current = h)} />

          {error && (
            <p className="sv-err" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="sv-btn" disabled={busy}>
            {busy ? "שולחים…" : "שליחה"} {!busy && <Arrow />}
          </button>
        </form>
      )}

      {step === "done" && (
        <section className="sv-card sv-pane sv-done" key="done">
          <div className="sv-confetti" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <i key={i} style={{ ["--i" as string]: i }} />
            ))}
          </div>
          <h2 className="sv-q sv-thanks">תודה! התשובה נשמרה.</h2>
          <p>שלחנו אישור למייל שלך. בעזרת ה&apos; נעדכן כשיהיו תוצאות.</p>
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
                  {copied ? "הועתק" : "העתקה"}
                </button>
              </div>
              <a href={shareGmail(shareUrl)} target="_blank" rel="noopener" className="sv-btn">
                {SHARE_BUTTON}
              </a>
            </div>
          )}
          <p className="sv-done-more">
            <a href="/he/services">
              מה עוד אנחנו בונים <Arrow />
            </a>
          </p>
        </section>
      )}
    </div>
  );
}
