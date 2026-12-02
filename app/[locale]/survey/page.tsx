import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { ArrowIcon } from "@/components/sections/Bits";
import { SurveyForm } from "@/components/SurveyForm";

/**
 * Landing page for "סקר העסקים הגדול" — the page the e-mail ad points to.
 * Hebrew only: the campaign and its copy exist in Hebrew alone.
 *
 * Accent: the site's peach by default. `?accent=green` shows the same page in
 * the site's green, so both can be compared live before choosing one. Once a
 * choice is made, set DEFAULT_ACCENT and the query string can be ignored.
 */
const DEFAULT_ACCENT: "peach" | "green" = "peach";

export const metadata: Metadata = {
  title: "סקר העסקים הגדול, וקונץ במתנה",
  description:
    "יש משהו בעסק שלך שגוזל זמן, חוזר על עצמו ומעצבן? ספרי לי מה, והקונץ שהכי הרבה בעלי עסקים יבקשו ייבנה בפועל — בחמישית מהמחיר.",
  alternates: { canonical: "/he/survey" },
};

const EXAMPLES: { t?: string; d: string }[] = [
  { t: "תזכורן תשלומים", d: "תשלום של לקוח נכשל? המערכת שולחת לו תזכורת לבד." },
  { d: "שיתוף קבצים גם למי שהאינטרנט אצלו חסום." },
  { d: "מערכת שמכינה הצעת מחיר חדשה על בסיס הצעות מחיר קודמות שלך." },
  { d: "צירוף נרשמים חדשים לרשימת התפוצה באופן אוטומטי, גם דרך המייל." },
];

export default async function SurveyPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ accent?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale) || locale !== "he") notFound();
  const { accent: q } = await searchParams;
  const accent = q === "green" || q === "peach" ? q : DEFAULT_ACCENT;

  return (
    <div className={`wrap survey sv-${accent}`}>
      {/* ── hero ─────────────────────────────────────────────── */}
      <section className="sv-hero hero-dots-bg">
        <div className="sv-hero-copy reveal">
          <span className="sv-ribbon">סקר העסקים הגדול</span>
          <h1>
            סקר העסקים הגדול, <em>וקונץ במתנה</em>
          </h1>
          <p className="lead">
            יש משהו בעסק שלך שגוזל זמן, חוזר על עצמו ומעצבן בכל פעם מחדש?
            <br />
            משהו שהיית רוצה שאוטומציה, AI או פטנט תוכנה מיוחד פשוט יעשו במקומך?
          </p>
          <p className="sv-strong">זה בדיוק מה שאני רוצה לשמוע ממך.</p>
          <div className="hcta">
            <a className="pill pill-w" href="#survey">
              כדי להשתתף בסקר יש ללחוץ כאן
              <ArrowIcon />
            </a>
          </div>
        </div>
        <div className="sv-hero-art reveal">
          <Image
            src={`/marketing/survey-leaves-${accent === "green" ? "green" : "warm"}.png`}
            alt="מימין עלה מלא ניירת, חשבוניות ופתקים דחופים; משמאל עלה רגוע עם מחשב מסודר שבו כל המשימות סומנו כבוצעו"
            width={1024}
            height={622}
            priority
            sizes="(max-width: 880px) 92vw, 460px"
          />
        </div>
      </section>

      {/* ── how it works ─────────────────────────────────────── */}
      <section className="sv-sec reveal">
        <div className="slab">
          <span className="t">איך זה עובד</span>
        </div>
        <div className="card sv-question">
          <p className="sv-k">כל מה שצריך זה לענות על שאלה אחת:</p>
          <p className="sv-qtext">
            מה הכי מתסכל אותך בהתנהלות העסק שלך, שהיית רוצה ש&quot;קונץ&quot; ממוחשב יעשה בשבילך?
          </p>
        </div>

        <p className="sv-exlabel">דוגמאות לקונצים (שבהחלט אפשר גם להזמין מהן):</p>
        <div className="sv-examples">
          {EXAMPLES.map((ex, i) => (
            <div className="card hoverable sv-ex" key={i}>
              <span className="sv-no">0{i + 1}</span>
              {ex.t && <h3>{ex.t}</h3>}
              <p>{ex.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── what you get ─────────────────────────────────────── */}
      <section className="sv-sec reveal">
        <div className="slab">
          <span className="t">מה יוצא לך מזה</span>
        </div>
        <div className="sv-gets">
          <div className="card sv-get">
            <div className="sv-big">
              <span className="num">1/5</span>
              <span className="sv-big-s">מהמחיר</span>
            </div>
            <p>
              את הקונץ שיככב בראש הרשימה, זה שהכי הרבה בעלי עסקים יבקשו, אני אפתח בפועל. כל מי שביקש אותו יקבל
              אותו בחמישית מהמחיר שאפשר להשיג היום.
            </p>
          </div>
          <div className="card sv-get sv-raffle">
            <span className="sv-tag">הגרלה</span>
            <p>
              ויש גם הגרלה: מישהי אחת מבין המשתתפים מקבלת את הקונץ שלה <strong>חינם לגמרי, לשנה שלמה.</strong>
            </p>
          </div>
        </div>
      </section>

      {/* ── who am I ─────────────────────────────────────────── */}
      <section className="sv-sec reveal">
        <div className="card sv-me">
          <Image src="/logo-mark.png" alt="" width={262} height={438} className="sv-me-mark" />
          <div>
            <p className="sv-k">מי אני</p>
            <p className="sv-me-t">
              אני תמר, מפתחת קונצים ממוחשבים ומערכות לעסקים. אני לוקחת את המשימות המעצבנות האלה, שאוכלות לך את
              היום, והופכת אותן למשהו שקורה לבד.
            </p>
          </div>
        </div>
      </section>

      {/* ── the survey ───────────────────────────────────────── */}
      <section className="sv-sec sv-formsec reveal" id="survey">
        <div className="sv-formhead">
          <h2>כדי להשתתף בסקר</h2>
          <p>דקה אחת מזמנך, וייתכן שהקונץ הבא שאפתח יהיה בדיוק זה שחסר לך.</p>
        </div>
        <div className="card sv-formcard">
          <SurveyForm />
        </div>
      </section>
    </div>
  );
}
