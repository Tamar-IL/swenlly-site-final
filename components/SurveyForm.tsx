"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useContent } from "./ContentProvider";
import { Turnstile, type TurnstileHandle } from "./Turnstile";

/**
 * The one-question survey on /he/survey. It posts to the same /api/lead as the
 * contact form, with source "survey", so answers land in the Airtable "Leads"
 * table (and the lead e-mail) without a new backend. The answer goes in
 * `message`; name and phone are required by the lead schema, and the raffle
 * needs a way to reach the winner anyway.
 */
const T = {
  answer: "מה הכי מתסכל אותך בהתנהלות העסק שלך, שהיית רוצה ש\"קונץ\" ממוחשב יעשה בשבילך?",
  answerPh: "למשל: כל חודש אני רודפת אחרי לקוחות שלא שילמו…",
  answerErr: "נא לכתוב מה הכי מתסכל אותך — זו כל השאלה :)",
  consent: "אני מאשר/ת קבלת עדכונים על תוצאות הסקר וההגרלה, וקבלת הודעות מסוונלי באימייל ובטלפון.",
  submit: "שליחת התשובה",
  ok: "תודה! התשובה שלך התקבלה ונכנסת לסקר ולהגרלה.",
};

export function SurveyForm() {
  const { content, locale } = useContent();
  const f = content.contact.form;
  const [state, setState] = useState<"idle" | "sending" | "ok" | "err">("idle");
  const [msg, setMsg] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const captcha = useRef<TurnstileHandle | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    if (fd.get("company")) return; // honeypot

    const answer = String(fd.get("answer") || "").trim();
    const name = String(fd.get("name") || "").trim();
    const phone = String(fd.get("phone") || "").trim();
    if (!answer) {
      setState("err");
      setMsg(T.answerErr);
      return;
    }
    if (!name || !phone) {
      setState("err");
      setMsg(f.missingErr);
      return;
    }
    if (!fd.get("consent")) {
      setState("err");
      setMsg(f.consentErr);
      return;
    }
    setState("sending");
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          email: fd.get("email"),
          message: answer,
          source: "survey",
          locale,
          consent: true,
          turnstileToken: token ?? undefined,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setState("ok");
        setMsg(T.ok);
        form.reset();
        captcha.current?.reset();
      } else {
        setState("err");
        setMsg(data.error || f.err);
        captcha.current?.reset();
      }
    } catch {
      setState("err");
      setMsg(f.err);
      captcha.current?.reset();
    }
  }

  if (state === "ok") {
    return (
      <div className="sv-done" role="status">
        <span className="sv-done-ico" aria-hidden="true">✓</span>
        <p>{msg}</p>
      </div>
    );
  }

  return (
    <form className="formgrid" onSubmit={onSubmit} noValidate>
      <div className="fld sv-q">
        <label htmlFor="sv-answer">{T.answer}</label>
        <textarea id="sv-answer" name="answer" required maxLength={2000} placeholder={T.answerPh} />
      </div>
      <div className="sv-row">
        <div className="fld">
          <label htmlFor="sv-name">{f.name}</label>
          <input id="sv-name" name="name" required autoComplete="name" />
        </div>
        <div className="fld">
          <label htmlFor="sv-phone">{f.phone}</label>
          <input id="sv-phone" name="phone" required inputMode="tel" autoComplete="tel" />
        </div>
      </div>
      <div className="fld">
        <label htmlFor="sv-email">{f.email}</label>
        <input id="sv-email" name="email" type="email" autoComplete="email" />
      </div>
      <label className="newsconsent" htmlFor="sv-consent">
        <input id="sv-consent" name="consent" type="checkbox" required />
        <span>
          {T.consent}{" "}
          <Link href={`/${locale}/privacy`} className="consentlink">
            {content.consent.policyLink}
          </Link>
        </span>
      </label>
      <Turnstile locale={locale} onToken={setToken} onReady={(h) => (captcha.current = h)} />
      <input className="hp" type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <button className="pill pill-w sv-submit" type="submit" disabled={state === "sending"}>
        {state === "sending" ? f.sending : T.submit}
      </button>
      {msg && <span className="formstatus err">{msg}</span>}
    </form>
  );
}
