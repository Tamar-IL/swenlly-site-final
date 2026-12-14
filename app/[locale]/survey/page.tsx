import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { SurveyFlow } from "@/components/survey/SurveyFlow";
import { VisitPing } from "@/components/survey/VisitPing";
import "./survey.css";

// Hebrew only. Not linked from anywhere on the site and not in the sitemap: the
// campaign brings people here directly.

const TITLE = "סקר העסקים הגדול וקונץ במתנה";
const DESC = "יש משהו בעסק שלך שגוזל זמן, חוזר על עצמו ומעצבן? ספרו לנו איזה קונץ ממוחשב הייתם רוצים — ואולי תקבלו אותו במתנה.";

export const metadata: Metadata = {
  title: { absolute: `${TITLE} · swenlly` },
  description: DESC,
  alternates: { canonical: "/he/survey", languages: {} },
  openGraph: { title: TITLE, description: DESC, url: "/he/survey", locale: "he_IL", type: "website" },
};

export function generateStaticParams() {
  return [{ locale: "he" }];
}

/** The thick black chevron of the campaign's yellow button. */
const Chevron = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M15.6 3.6a1.6 1.6 0 0 1 0 2.3L9.5 12l6.1 6.1a1.6 1.6 0 1 1-2.3 2.3L6 13.1a1.6 1.6 0 0 1 0-2.2l7.3-7.3a1.6 1.6 0 0 1 2.3 0z" />
  </svg>
);

/** The campaign's orange starburst. */
const Burst = () => (
  <svg className="sv-burst" viewBox="0 0 100 100" aria-hidden="true">
    <g stroke="#ff7a1a" strokeWidth="9" strokeLinecap="round">
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        return <line key={i} x1={50 + 14 * Math.cos(a)} y1={50 + 14 * Math.sin(a)} x2={50 + 42 * Math.cos(a)} y2={50 + 42 * Math.sin(a)} />;
      })}
    </g>
    <circle cx="50" cy="50" r="15" fill="#ff8a2a" />
  </svg>
);

/** The campaign's blue light streaks, behind everything. */
const Neon = () => (
  <svg className="sv-neon" viewBox="0 0 1440 2600" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
    <defs>
      <filter id="svGlow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="10" />
      </filter>
    </defs>
    {[
      "M-60 40 C 240 180, 420 -40, 760 -60",
      "M-80 120 C 160 260, 380 60, 620 -40",
      "M1500 520 C 1300 640, 1240 820, 1500 980",
      "M1520 600 C 1360 700, 1320 860, 1520 940",
      "M-80 1500 C 140 1380, 220 1620, -40 1780",
      "M-60 2300 C 300 2200, 620 2480, 1000 2660",
      "M1500 1900 C 1260 2000, 1300 2240, 1540 2380",
    ].map((d, i) => (
      <g key={i}>
        <path d={d} stroke="#1f6bff" strokeWidth={i % 2 ? 10 : 16} fill="none" filter="url(#svGlow)" opacity=".75" />
        <path d={d} stroke="#8fc2ff" strokeWidth={i % 2 ? 1.5 : 2.5} fill="none" opacity=".9" />
      </g>
    ))}
  </svg>
);

/** The swenlly drop, set in the margin beside a paragraph. */
const Mark = () => <img src="/brand/swenlly-drop-green.png" alt="" className="sv-mark" aria-hidden="true" />;

export default async function SurveyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== "he") notFound();

  return (
    <div className="sv">
      <VisitPing />
      <Neon />

      <header className="sv-top">
        <img src="/brand/swenlly-logo-ai-white.webp" alt="swenlly.AI" className="sv-logo" />
      </header>

      {/* HERO */}
      <section className="sv-hero sv-pre">
        <div className="sv-wrap">
          <h1 className="sv-h1">
            סקר העסקים הגדול <span className="sv-g">וקונץ במתנה:</span>
          </h1>
          <p className="sv-lead">
            יש משהו בעסק שלך שגוזל זמן, חוזר על עצמו ו<u className="sv-u">מעצבן</u> בכל פעם מחדש?
          </p>
          <p className="sv-sub">
            משהו שהיית רוצה שאוטומציה, AI או פטנט תוכנה מיוחד פשוט <u className="sv-u">יעשו במקומך</u>?
          </p>
          <div className="sv-neon-box blue">
            <p className="sv-say">זה בדיוק מה שאני רוצה לשמוע ממך.</p>
          </div>
          <a href="#question" className="sv-cta sv-cta-hero">
            לענות לסקר
            <Chevron />
          </a>
        </div>
      </section>

      <div className="sv-wrap">
        {/* HOW IT WORKS + QUESTION */}
        <section id="question" className="sv-q">
          <h2 className="sv-lbl sv-pre">איך זה עובד</h2>
          <p className="sv-how sv-pre">כל מה שצריך זה לענות על שאלה אחת:</p>
          <h2 className="sv-question sv-pre">
            מה הכי מתסכל אותך בהתנהלות העסק שלך, שהיית רוצה ש&quot;קונץ&quot; ממוחשב יעשה בשבילך?
          </h2>
          <SurveyFlow />
        </section>

        {/* WHAT YOU GET */}
        <section className="sv-sec sv-pre">
          <h2 className="sv-lbl">מה יוצא לך מזה</h2>
          <div className="sv-neon-box orange sv-get">
            <Burst />
          <div className="sv-text sv-marked">
            <Mark />
            <div>
            <p>
              את הקונץ שיככב בראש הרשימה, זה שהכי הרבה בעלי עסקים יבקשו, נפתח בפועל. כל מי שביקש אותו יקבל{" "}
              <b>בחצי מהמחיר</b> שאפשר להשיג היום.
            </p>
            <p>
              ויש גם הגרלה: לאחד מהמשתתפים ניתן את הקונץ <b>חינם לגמרי, לשנה שלמה.</b>🔥🔥
            </p>
            </div>
          </div>
          </div>
        </section>

        {/* WHO WE ARE */}
        <section className="sv-sec sv-pre">
          <h2 className="sv-lbl">מי אנחנו?</h2>
          <div className="sv-text sv-marked">
            <Mark />
            <div>
            <p>
              <b>סוונלי</b>, מפתחים קונצים ממוחשבים ומערכות לעסקים.
              <br />
              אנחנו לוקחים את המשימות המעצבנות האלה, שאוכלות לך את היום, והופכים אותן למשהו שקורה לבד.
            </p>
            </div>
          </div>
        </section>

        {/* BOTTOM CTA */}
        <section className="sv-end sv-pre">
          <p className="sv-end-t">כדי להשתתף בסקר יש ללחוץ כאן:</p>
          <a href="#question" className="sv-cta sv-cta-big">
            לענות לסקר
            <Chevron />
          </a>
          <p className="sv-end-s">דקה אחת מזמנך, וייתכן שהקונץ הבא שנפתח יהיה בדיוק זה שחסר לך.</p>
        </section>
      </div>

      {/* FOOTER */}
      <footer className="sv-foot">
        <div className="sv-wrap sv-foot-in">
          <img src="/brand/swenlly-logo-ai-white.webp" alt="swenlly.AI" className="sv-logo sm" />
          <div className="sv-foot-links">
            <a href="mailto:info@swenlly.com">info@swenlly.com</a>
            <a href="tel:0548568066" className="lat">
              054-8568066
            </a>
            <Link href="/he/booking">קביעת שיחה</Link>
          </div>
          <Link href="/he/privacy" className="sv-foot-legal">
            מדיניות פרטיות
          </Link>
        </div>
      </footer>
    </div>
  );
}
