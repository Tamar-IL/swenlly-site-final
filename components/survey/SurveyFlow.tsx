"use client";

import { useEffect, useRef, useState } from "react";
import { SURVEY_OPTIONS } from "@/lib/survey/options";
import { Turnstile, type TurnstileHandle } from "../Turnstile";

type Step = "pick" | "details" | "done";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAVE_KEY = "sv-state";

/** Each konz gets a tinted tile: a soft wash of its colour with the icon
 *  drawn in that colour. */
const ICONS: Record<string, { color: string; path: string }> = {
  // cloud with an up arrow: sharing files
  files: { color: "#5AB8F0", path: "M7 18a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 18 8.5a4 4 0 0 1 0 9.5M12 12v8M9 15l3-3 3 3" },
  // calculator: a price quote
  quotes: { color: "#F5B946", path: "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 7h8M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01" },
  // person with a plus: new subscriber
  mailing: { color: "#F2709C", path: "M15 19v-1.5A3.5 3.5 0 0 0 11.5 14h-5A3.5 3.5 0 0 0 3 17.5V19M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 8v6M16 11h6" },
  // sparkles: AI
  secretary: { color: "#A78BFA", path: "M10 3l1.6 4.4L16 9l-4.4 1.6L10 15l-1.6-4.4L4 9l4.4-1.6zM18 14l.8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8z" },
  // globe: a web page
  landing: { color: "#3DD6C0", path: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" },
  // clock: appointments
  appointments: { color: "#A5D145", path: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2" },
  // light bulb: your own idea
  other: { color: "#E7E9E3", path: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z" },
};

function Tile({ id }: { id: string }) {
  const ic = ICONS[id];
  return (
    <span className="sv-tile" style={{ color: ic.color, background: `${ic.color}1F` }} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d={ic.path} />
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

  const box = useRef<HTMLDivElement>(null);
  const otherRef = useRef<HTMLTextAreaElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  // A refresh should not lose the answer.
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(SAVE_KEY) || "null");
      if (s?.done) setStep("done");
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(SAVE_KEY, JSON.stringify({ done: step === "done" }));
    } catch {}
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
        body: JSON.stringify({ choices: [id], other: otherText }),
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
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error || "משהו השתבש. נסו שוב בעוד רגע.");
        captcha.current?.reset();
        return;
      }
      setStep("done");
      toTop();
    } catch {
      setError("אין חיבור כרגע. נסו שוב בעוד רגע.");
    } finally {
      setBusy(false);
    }
  }

  const picked = SURVEY_OPTIONS.find((o) => o.id === choice);

  return (
    <>
    {step === "pick" && <h3 className="sv-h3">דוגמאות לקונצים (שבהחלט אפשר גם להזמין מהן):</h3>}
    <div ref={box} className="sv-box">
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
          <p>אישור נשלח אליך למייל. בעזרת ה&apos; נעדכן בתוצאות ובזוכה.</p>
          <div className="sv-done-more">
            <span>בינתיים, אפשר להכיר אותנו קצת יותר</span>
            <a href="/he/services" className="sv-white">
              לשירותים של סוונלי <Arrow />
            </a>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
