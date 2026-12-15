"use client";

import { useEffect, useRef, useState } from "react";
import { SURVEY_OPTIONS } from "@/lib/survey/options";
import { SHARE_INVITE, SHARE_BUTTON, shareGmail } from "@/lib/survey/share";
import { Turnstile, type TurnstileHandle } from "../Turnstile";
import { getOrigin } from "./VisitPing";

type Step = "pick" | "details" | "done";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAVE_KEY = "sv-state";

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
          <p className="sv-step">שאלה 1 מתוך 2</p>
          <h2 id="sv-q" className="sv-q">
            איזו משימה בעסק היית רוצה שתקרה לבד?
          </h2>
          <p className="sv-hint">בוחרים אחת. אם אין כאן מה שחיפשת, אפשר לכתוב בעצמך באפשרות האחרונה.</p>

          <div className="sv-opts" role="radiogroup" aria-labelledby="sv-q">
            {SURVEY_OPTIONS.map((o) =>
              o.id === "other" && otherOpen ? (
                <div key={o.id} className="sv-opt is-open">
                  <label htmlFor="sv-other" className="sv-opt-row">
                    <span className="sv-radio on" aria-hidden="true" />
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
                    המשך
                  </button>
                </div>
              ) : (
                <button key={o.id} type="button" role="radio" aria-checked={choice === o.id} className="sv-opt" onClick={() => pick(o.id)}>
                  <span className={`sv-radio ${choice === o.id ? "on" : ""}`} aria-hidden="true" />
                  <span>
                    {o.id === "other" ? "משהו אחר" : (
                      <>
                        {o.lead && <b>{o.lead} </b>}
                        {o.text}
                      </>
                    )}
                  </span>
                </button>
              )
            )}
          </div>
        </section>
      )}

      {step === "details" && picked && (
        <form className="sv-card sv-pane" key="details" onSubmit={submit} noValidate>
          <p className="sv-step">שאלה 2 מתוך 2</p>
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
            {busy ? "שולחים…" : "שליחה"}
          </button>
        </form>
      )}

      {step === "done" && (
        <section className="sv-card sv-pane sv-done" key="done">
          <h2 className="sv-q">תודה, התשובה נשמרה.</h2>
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
