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
      <section className="sv-hero hero-dots-bg">
        <div className="sv-wrap">
          <h1 className="sv-h1">
            סקר העסקים הגדול
            <br />
            <span className="sv-g">וקונץ במתנה:</span>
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
          <div className="sv-lbl">איך זה עובד</div>
          <p className="sv-how">כל מה שצריך זה לענות על שאלה אחת:</p>
          <h2 className="sv-question">
            מה הכי מתסכל אותך בהתנהלות העסק שלך, שהיית רוצה ש&quot;קונץ&quot; ממוחשב יעשה בשבילך?
          </h2>
          <SurveyFlow />
        </section>

        {/* WHAT YOU GET */}
        <section className="sv-sec">
          <div className="sv-lbl">מה יוצא לך מזה</div>
          <div className="sv-facts">
            <div className="sv-fact">
              <span className="sv-tile" style={{ background: "#62B043" }} aria-hidden="true">
                <Icon d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM17 6h3v2a3 3 0 0 1-3 3M7 6H4v2a3 3 0 0 0 3 3" />
              </span>
              <p>
                את הקונץ שיככב בראש הרשימה, זה שהכי הרבה בעלי עסקים יבקשו, אני אפתח בפועל. כל מי שביקש אותו יקבל
                אותו <b>בחמישית מהמחיר</b> שאפשר להשיג היום.
              </p>
            </div>
            <div className="sv-fact">
              <span className="sv-tile" style={{ background: "#8B6CF0" }} aria-hidden="true">
                <Icon d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7Zm0 0h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7Z" />
              </span>
              <p>
                ויש גם הגרלה: לאחד מהמשתתפים ניתן את הקונץ <b>חינם לגמרי, לשנה שלמה</b>.
              </p>
            </div>
          </div>
        </section>

        {/* WHO WE ARE */}
        <section className="sv-sec">
          <div className="sv-lbl">מי אנחנו?</div>
          <div className="sv-who">
            <img src="/brand/swenlly-chat-icon.webp" alt="" className="sv-who-ic" />
            <p>
              <b>סוונלי</b>, מפתחים קונצים ממוחשבים ומערכות לעסקים. אנחנו לוקחים את המשימות המעצבנות האלה, שאוכלות לך
              את היום, והופכים אותן למשהו שקורה לבד.
            </p>
          </div>
        </section>

        {/* BOTTOM CTA */}
        <section className="sv-end">
          <p className="sv-end-t">כדי להשתתף בסקר יש ללחוץ כאן:</p>
          <a href="#question" className="sv-cta">
            לענות לסקר
            <Icon d="M19 12H5M11 6l-6 6 6 6" />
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
