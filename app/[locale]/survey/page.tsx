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

export default async function SurveyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== "he") notFound();

  return (
    <div className="sv">
      <VisitPing />
      <div className="sv-blobs" aria-hidden="true">
        <i className="b1" />
        <i className="b2" />
        <i className="b3" />
      </div>

      <header className="sv-top wrap">
        <img src="/brand/swenlly-logo-ai-white.webp" alt="swenlly.AI" className="sv-logo" />
      </header>

      {/* ── HERO ───────────────────────────────────────── */}
      <section className="sv-hero wrap">
        <span className="sv-chip">
          <span className="sv-dot" /> סקר קצר · דקה אחת · פרס אמיתי
        </span>
        <h1 className="sv-h1">
          סקר העסקים הגדול <span className="sv-grad">וקונץ במתנה:</span>
        </h1>

        <div className="sv-intro">
          <p className="sv-big">
            יש משהו בעסק שלך שגוזל זמן, חוזר על עצמו ומעצבן בכל פעם מחדש?
          </p>
          <p>משהו שהיית רוצה שאוטומציה, AI או פטנט תוכנה מיוחד פשוט יעשו במקומך?</p>
          <p className="sv-hl">זה בדיוק מה שאני רוצה לשמוע ממך.</p>
        </div>

        <a href="#question" className="sv-cta">
          לענות על השאלה <span aria-hidden="true">↓</span>
        </a>

        <div className="sv-floaters" aria-hidden="true">
          <span>⚡</span>
          <span>🤖</span>
          <span>🎁</span>
          <span>📅</span>
          <span>💡</span>
        </div>
      </section>

      {/* ── HOW IT WORKS ───────────────────────────────── */}
      <section className="sv-how wrap">
        <h2 className="sv-h2">
          <span className="sv-tag t-violet">איך זה עובד</span>
        </h2>
        <p className="sv-how-lead">כל מה שצריך זה לענות על שאלה אחת:</p>
        <p className="sv-question">
          מה הכי מתסכל אותך בהתנהלות העסק שלך, שהיית רוצה ש&quot;קונץ&quot; ממוחשב יעשה בשבילך?
        </p>
      </section>

      {/* ── THE QUESTION ───────────────────────────────── */}
      <section id="question" className="sv-qwrap wrap">
        <SurveyFlow />
      </section>

      {/* ── WHAT YOU GET ───────────────────────────────── */}
      <section className="sv-get wrap">
        <div className="sv-get-grid">
          <div className="sv-card c-green">
            <span className="sv-ico" aria-hidden="true">🏆</span>
            <h2 className="sv-h3">מה יוצא לך מזה</h2>
            <p>
              את הקונץ שיככב בראש הרשימה, זה שהכי הרבה בעלי עסקים יבקשו, אני אפתח בפועל. כל מי שביקש אותו
              יקבל אותו <b className="sv-mark">בחמישית מהמחיר</b> שאפשר להשיג היום.
            </p>
          </div>
          <div className="sv-card c-pink">
            <span className="sv-ico" aria-hidden="true">🎁</span>
            <h2 className="sv-h3">ויש גם הגרלה</h2>
            <p>
              לאחד מהמשתתפים ניתן את הקונץ <b className="sv-mark m-pink">חינם לגמרי, לשנה שלמה</b>.
            </p>
          </div>
          <div className="sv-card c-sky">
            <span className="sv-ico" aria-hidden="true">👋</span>
            <h2 className="sv-h3">מי אנחנו?</h2>
            <p>
              סוונלי, מפתחים קונצים ממוחשבים ומערכות לעסקים. אנחנו לוקחים את המשימות המעצבנות האלה, שאוכלות
              לך את היום, והופכים אותן למשהו שקורה לבד.
            </p>
          </div>
        </div>
      </section>

      {/* ── BOTTOM CTA ─────────────────────────────────── */}
      <section className="sv-bottom wrap">
        <div className="sv-bottom-in">
          <p className="sv-bottom-t">
            כדי להשתתף בסקר יש ללחוץ כאן:
          </p>
          <a href="#question" className="sv-cta sv-cta-lg">
            לסקר <span aria-hidden="true">←</span>
          </a>
          <p className="sv-bottom-s">דקה אחת מזמנך, וייתכן שהקונץ הבא שנפתח יהיה בדיוק זה שחסר לך.</p>
        </div>
      </section>

      {/* ── FOOTER ─────────────────────────────────────── */}
      <footer className="sv-foot">
        <div className="wrap sv-foot-in">
          <img src="/brand/swenlly-logo-ai-white.webp" alt="swenlly.AI" className="sv-logo sm" />
          <div className="sv-foot-links">
            <a href="mailto:info@swenlly.com">
              <span aria-hidden="true">✉️</span> info@swenlly.com
            </a>
            <a href="tel:0548568066">
              <span aria-hidden="true">📞</span> <span className="lat">054-8568066</span>
            </a>
            <Link href="/he/booking">
              <span aria-hidden="true">📅</span> לקביעת שיחת ייעוץ
            </Link>
          </div>
          <Link href="/he/privacy" className="sv-foot-legal">
            מדיניות פרטיות
          </Link>
        </div>
      </footer>
    </div>
  );
}
