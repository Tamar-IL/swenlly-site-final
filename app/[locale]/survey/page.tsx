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

const Arrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
);

export default async function SurveyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== "he") notFound();

  return (
    <div className="sv">
      <VisitPing />

      <main className="sv-col">
        {/* HERO */}
        <section className="sv-intro sv-pre">
          <h1>
            סקר העסקים הגדול{" "}
<span className="sv-g">וקונץ במתנה:</span>
          </h1>
        </section>

        {/* HOW IT WORKS + QUESTION */}
        <div id="question" className="sv-anchor">
          <SurveyFlow
            head={
              <>
                <p className="sv-kicker">איך זה עובד</p>
                <p className="sv-how">כל מה שצריך זה לענות על שאלה אחת:</p>
                <h2 className="sv-q">
                  מה הכי מתסכל אותך בהתנהלות העסק שלך, שהיית רוצה ש&quot;קונץ&quot; ממוחשב יעשה בשבילך?
                </h2>
              </>
            }
          />
        </div>

        {/* WHY WE ASK, below the list */}
        <section className="sv-why sv-pre">
          <p className="sv-lead">
            יש משהו בעסק שלך שגוזל זמן, חוזר על עצמו ו<u className="sv-u">מעצבן</u> בכל פעם מחדש?
          </p>
          <p className="sv-sub">
            משהו שהיית רוצה שאוטומציה, AI או פטנט תוכנה מיוחד פשוט <u className="sv-u">יעשו במקומך</u>?
          </p>
          <p className="sv-say">זה בדיוק מה שאני רוצה לשמוע ממך.</p>
          <a href="#question" className="sv-btn sv-btn-lg">
            לענות לסקר <Arrow />
          </a>
        </section>

        {/* WHAT YOU GET */}
        <section className="sv-card sv-info sv-pre">
          <h2 className="sv-h2">מה יוצא לך מזה</h2>
          <p>
            את הקונץ שיככב בראש הרשימה, זה שהכי הרבה בעלי עסקים יבקשו, נפתח בפועל. כל מי שביקש אותו יקבל{" "}
            <b>בחצי מהמחיר</b> שאפשר להשיג היום.
          </p>
          <p>
            ויש גם הגרלה: לאחד מהמשתתפים ניתן את הקונץ <b className="sv-hl">חינם לגמרי, לשנה שלמה.</b>🔥🔥
          </p>
        </section>

        {/* WHO WE ARE */}
        <section className="sv-card sv-info sv-pre">
          <h2 className="sv-h2">מי אנחנו?</h2>
          <p>
            <b>סוונלי</b>, מפתחים קונצים ממוחשבים ומערכות לעסקים.
            <br />
            אנחנו לוקחים את המשימות המעצבנות האלה, שאוכלות לך את היום, והופכים אותן למשהו שקורה לבד.
          </p>
        </section>

        {/* BOTTOM CTA */}
        <section className="sv-end sv-pre">
          <p className="sv-end-t">כדי להשתתף בסקר יש ללחוץ כאן:</p>
          <a href="#question" className="sv-btn">
            לענות לסקר <Arrow />
          </a>
          <p className="sv-end-s">דקה אחת מזמנך, וייתכן שהקונץ הבא שנפתח יהיה בדיוק זה שחסר לך.</p>
        </section>

        {/* FOOTER */}
        <footer className="sv-foot">
          <img src="/brand/swenlly-logo-ai-ink-email.png" alt="swenlly.AI" className="sv-foot-logo" />
          <p className="sv-foot-links">
            <a href="mailto:info@swenlly.com">info@swenlly.com</a>
            <span aria-hidden="true">·</span>
            <a href="tel:0548568066" dir="ltr">054-8568066</a>
            <span aria-hidden="true">·</span>
            <Link href="/he/booking">קביעת שיחה</Link>
            <span aria-hidden="true">·</span>
            <Link href="/he/privacy">מדיניות פרטיות</Link>
          </p>
        </footer>
      </main>
    </div>
  );
}
