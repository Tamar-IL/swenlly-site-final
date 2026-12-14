"use client";

import { useEffect, useRef, useState } from "react";
import { SURVEY_OPTIONS, MAX_CHOICES } from "@/lib/survey/options";
import { Turnstile, type TurnstileHandle } from "../Turnstile";

type Step = "pick" | "details" | "done";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAVE_KEY = "sv-state";


export function SurveyFlow() {
  const [step, setStep] = useState<Step>("pick");
  const [choices, setChoices] = useState<string[]>([]);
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

  const box = useRef<HTMLDivElement>(null);
  const otherRef = useRef<HTMLTextAreaElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  // A refresh or an accidental back-swipe should not lose what was picked.
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(SAVE_KEY) || "null");
      if (s && Array.isArray(s.choices)) {
        setChoices(s.choices.filter((c: string) => SURVEY_OPTIONS.some((o) => o.id === c)).slice(0, MAX_CHOICES));
        setOther(String(s.other || ""));
        if (s.done) setStep("done");
      }
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(SAVE_KEY, JSON.stringify({ choices, other, done: step === "done" }));
    } catch {}
  }, [choices, other, step]);

  function scrollToBox() {
    box.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function bump(msg: string) {
    setNudge(msg);
  }

  function toggle(id: string) {
    setNudge(null);
    if (choices.includes(id)) {
      setChoices(choices.filter((c) => c !== id));
      return;
    }
    if (choices.length >= MAX_CHOICES) {
      bump(`אפשר לבחור עד ${MAX_CHOICES} קונצים. כדי להחליף, בטלו אחד מהם.`);
      return;
    }
    setChoices([...choices, id]);
    if (id === "other") setTimeout(() => otherRef.current?.focus(), 60);
  }

  async function goDetails() {
    if (!choices.length) return bump("נא לבחור לפחות קונץ אחד");
    if (choices.includes("other") && !other.trim()) {
      otherRef.current?.focus();
      return bump("ספרו לנו בכמה מילים איזה קונץ הייתם רוצים");
    }
    setNudge(null);
    setStep("details");
    scrollToBox();
    setTimeout(() => emailRef.current?.focus({ preventScroll: true }), 450);
    // Saved now, so a choice still counts even if the details never come.
    try {
      const res = await fetch("/api/survey/choice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choices, other: choices.includes("other") ? other : "" }),
      });
      const data = await res.json();
      if (data?.id) setAnswerId(data.id);
    } catch {}
  }

  const emailOk = EMAIL_RE.test(email.trim());
  const ready = emailOk && consent;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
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
          choices,
          other: choices.includes("other") ? other : "",
          email,
          name,
          phone,
          message: hasMsg ? message : "",
          consent: true,
          turnstileToken: token ?? undefined,
          hp,
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error || "משהו השתבש. נסו שוב בעוד רגע.");
        captcha.current?.reset();
        return;
      }
      setStep("done");
      scrollToBox();
    } catch {
      setError("אין חיבור כרגע. נסו שוב בעוד רגע.");
    } finally {
      setBusy(false);
    }
  }

  const progress = step === "pick" ? (choices.length ? 40 : 12) : step === "details" ? (ready ? 90 : 66) : 100;

  return (
    <div ref={box} className={`sv-box step-${step}`}>
      <div className="sv-steps" aria-hidden={step === "done"}>
        <div className="sv-bar">
          <i style={{ width: `${progress}%` }} />
        </div>
        <div className="sv-steplabels">
          <span className={step === "pick" ? "on" : "ok"}>1 · בוחרים קונץ</span>
          <span className={step === "details" ? "on" : step === "done" ? "ok" : ""}>2 · איך נמצא אותך</span>
          <span className={step === "done" ? "on" : ""}>3 · סיום</span>
        </div>
      </div>

      {/* STEP 1 — pick */}
      {step === "pick" && (
        <div className="sv-pane" key="pick">
          <div className="sv-pane-head">
            <h2 className="sv-h3">דוגמאות לקונצים (שבהחלט אפשר גם להזמין מהן):</h2>
            <span className={`sv-count ${choices.length ? "has" : ""}`}>
              {choices.length ? `נבחרו ${choices.length} מתוך ${MAX_CHOICES}` : `אפשר לבחור עד ${MAX_CHOICES}`}
            </span>
          </div>

          <div className="sv-opts" role="group" aria-label="בחירת קונצים">
            {SURVEY_OPTIONS.map((o, i) => {
              const on = choices.includes(o.id);
              return (
                <button
                  key={o.id}
                  type="button"
                  className={`sv-opt ${on ? "on" : ""} ${o.id === "other" ? "is-other" : ""}`}
                  aria-pressed={on}
                  onClick={() => toggle(o.id)}
                >
                  <span className="sv-num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="sv-opt-t">
                    {o.lead && <b>{o.lead} </b>}
                    {o.text}
                  </span>
                  <span className="sv-check" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                  </span>
                </button>
              );
            })}
          </div>

          {choices.includes("other") && (
            <div className="sv-other">
              <label htmlFor="sv-other">איזה קונץ היית רוצה?</label>
              <textarea
                id="sv-other"
                ref={otherRef}
                value={other}
                maxLength={500}
                rows={3}
                onChange={(e) => setOther(e.target.value)}
                placeholder="למשל: שכל הזמנה מהאתר תיכנס לבד לגיליון ותשלח לי הודעה…"
              />
            </div>
          )}

          {nudge && (
            <p className="sv-nudge" role="alert">
              {nudge}
            </p>
          )}

          <div className="sv-actions">
            <button type="button" className={`sv-btn ${choices.length ? "live" : ""}`} onClick={goDetails}>
              שליחה <span aria-hidden="true">←</span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 2 — details */}
      {step === "details" && (
        <form className="sv-pane" key="details" onSubmit={submit} noValidate>
          <div className="sv-pane-head">
            <h2 className="sv-h3">איך ליצור קשר במידה והזכייה תהיה שלך?</h2>
          </div>

          <div className="sv-picked">
            {choices.map((c) => {
              const o = SURVEY_OPTIONS.find((x) => x.id === c)!;
              return (
                <span key={c} className="sv-pick">
                  {c === "other" ? other.trim().slice(0, 40) || o.text : o.label}
                </span>
              );
            })}
          </div>

          <div className="sv-fields">
            <label className="sv-field wide">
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
                className={emailOk ? "good" : ""}
              />
            </label>
            <label className="sv-field">
              <span>שם</span>
              <input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
            </label>
            <label className="sv-field">
              <span>טלפון</span>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={30}
              />
            </label>
          </div>

          <button type="button" className={`sv-msg-toggle ${hasMsg ? "on" : ""}`} onClick={() => setHasMsg(!hasMsg)}>
            יש לי משהו להגיד {hasMsg ? "−" : "+"}
          </button>
          {hasMsg && (
            <label className="sv-field wide sv-msg">
              <span>ההודעה שלך</span>
              <textarea rows={3} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
            </label>
          )}

          <label className={`sv-consent ${consent ? "on" : ""}`}>
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => {
                setConsent(e.target.checked);
                setError(null);
              }}
            />
            <span className="sv-box-ic" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            </span>
            <span>
              אני מאשר/ת לקבל מסוונלי טיפים ועדכונים במייל (
              <a href="/he/privacy" target="_blank" rel="noopener">
                מדיניות פרטיות
              </a>
              )
            </span>
          </label>

          {/* Honeypot: invisible to people, irresistible to bots. */}
          <input
            className="sv-hp"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={hp}
            onChange={(e) => setHp(e.target.value)}
          />

          <Turnstile locale="he" onToken={setToken} onReady={(h) => (captcha.current = h)} />

          {error && (
            <p className="sv-nudge" role="alert">
              {error}
            </p>
          )}

          <div className="sv-actions split">
            <button
              type="button"
              className="sv-back"
              onClick={() => {
                setStep("pick");
                setError(null);
                scrollToBox();
              }}
            >
              <span aria-hidden="true">→</span> הקודם
            </button>
            <button type="submit" className={`sv-btn ${ready ? "live" : "dim"}`} disabled={busy}>
              {busy ? "שולחים…" : "שליחה"}
            </button>
          </div>
        </form>
      )}

      {/* DONE */}
      {step === "done" && (
        <div className="sv-pane sv-done" key="done">
          <div className="sv-done-ic" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </div>
          <h2 className="sv-h2b">קיבלנו את הבחירה שלך!</h2>
          <p>אישור נשלח אליך למייל. בעזרת ה&apos; נעדכן בתוצאות ובזוכה.</p>
          <div className="sv-done-more">
            <p>בינתיים, אפשר להכיר אותנו קצת יותר:</p>
            <a href="/he/services" className="sv-btn live">
              לשירותים של סוונלי <span aria-hidden="true">←</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
