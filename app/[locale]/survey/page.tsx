import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { SurveyFlow } from "@/components/survey/SurveyFlow";
import { VisitPing } from "@/components/survey/VisitPing";
import "./survey.css";

// Hebrew only. Not linked from anywhere on the site and not in the sitemap: the
// campaign brings people here directly.
//
// Built like a plain form, on purpose: the person came to answer one question,
// so the page opens on that question, says once what it is for and what they
// get, and keeps everything about us to one line at the bottom.

const TITLE = "סקר קצר לבעלי עסקים";
const DESC = "שאלה אחת, בערך דקה: איזו משימה בעסק היית רוצה שתקרה לבד? הכלי שהכי הרבה יבקשו ייבנה, ומשתתף אחד יקבל אותו חינם לשנה.";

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

      <main className="sv-col">
        <section className="sv-intro sv-pre">
          <span className="sv-sticker">
            יש גם
            <br />
            מתנה
          </span>
          <p className="sv-kicker">סקר קצר לבעלי עסקים · דקה אחת</p>
          <h1>
            מה היית רוצה שיקרה בעסק{" "}
            <span className="sv-mark">
              לבד?
              <svg viewBox="0 0 120 16" preserveAspectRatio="none" aria-hidden="true">
                <path d="M3 11c22-6 46-8 70-5 15 2 29 3 44-1" />
              </svg>
            </span>
          </h1>
          <p className="sv-lead">בוחרים משימה אחת שמעיקה עליך. את מה שהכי הרבה יבחרו, אנחנו בונים.</p>
          <ul className="sv-gets">
            <li>
              <b>חצי מחיר</b> לכל מי שבחר בו
            </li>
            <li>
              <b>חינם לשנה</b> למשתתף אחד, בהגרלה
            </li>
          </ul>
        </section>

        <SurveyFlow />

        <footer className="sv-foot">
          <p>
            הסקר נערך על ידי סוונלי, שבונה כלים ממוחשבים לעסקים.
          </p>
          <p className="sv-foot-links">
            <a href="mailto:info@swenlly.com">info@swenlly.com</a>
            <span aria-hidden="true">·</span>
            <a href="tel:0548568066" dir="ltr">054-8568066</a>
            <span aria-hidden="true">·</span>
            <Link href="/he/privacy">מדיניות פרטיות</Link>
          </p>
        </footer>
      </main>
    </div>
  );
}
