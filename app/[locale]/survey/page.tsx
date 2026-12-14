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

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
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

      <header className="sv-top">
        <img src="/brand/swenlly-logo-ai-white.webp" alt="swenlly.AI" className="sv-logo" />
      </header>

      {/* HERO */}
      <section className="sv-hero hero-dots-bg sv-pre">
        <div className="sv-wrap">
          <h1 className="sv-h1">
            סקר העסקים הגדול <span className="sv-g">וקונץ במתנה:</span>
          </h1>
          <p className="sv-lead">יש משהו בעסק שלך שגוזל זמן, חוזר על עצמו ומעצבן בכל פעם מחדש?</p>
          <p className="sv-sub">משהו שהיית רוצה שאוטומציה, AI או פטנט תוכנה מיוחד פשוט יעשו במקומך?</p>
          <p className="sv-say">זה בדיוק מה שאני רוצה לשמוע ממך.</p>
          <a href="#question" className="sv-cta sv-cta-hero">
            לענות לסקר
            <Icon d="M12 5v14M6 13l6 6 6-6" />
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
          <a href="#question" className="sv-cta">
            לענות לסקר
            <Icon d="M19 12H5M11 6l-6 6 6 6" />
          </a>
          <p className="sv-end-s">דקה אחת מזמנך, וייתכן שהקונץ הבא שנפתח יהיה בדיוק זה שחסר לך.</p>
        </section>
      </div>

      {/* FOOTER */}
      <footer className="sv-foot sv-pre">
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
