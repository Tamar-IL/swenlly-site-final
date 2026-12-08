"use client";

import { useState } from "react";
import Image, { type StaticImageData } from "next/image";
import gili from "@/public/avatars/gili.webp";
import shoshi from "@/public/avatars/shoshi.jpg";
import chani from "@/public/avatars/chani.webp";
import tene from "@/public/avatars/tene.jpg";

/* Verbatim testimonials extracted from the client's own screenshots. Do not edit the text. */
type Item = {
  /* Phrases to set in bold. These are lifted from `quote` verbatim and matched
     literally, so emphasis never becomes a licence to reword the quote — if a
     phrase stops matching it simply stops being bold, and the text still reads
     exactly as the client wrote it. */
  emphasis?: string[];
  /* no photo supplied — the first letter of the name stands in for it */
  img?: StaticImageData;
  name: string;
  role: string;
  stars: number;
  quote: string;
  /* brand logo instead of a face — shown contained on white, not cropped */
  logo?: boolean;
};

const ITEMS: Item[] = [
  {
    img: gili,
    name: "גילי מרגי",
    role: "רשת חוגי אנגלית לילדים",
    stars: 5,
    emphasis: ["אמינה, מסורה לעבודה ומקצועית"],
    quote:
      "תמר אשת מקצוע מאד אמינה, מסורה לעבודה ומקצועית. ממש נהניתי מהשירות שלה והיא עדיין ממשיכה ללוות אותי בכל שאלה והדרכה, ממליצה עליה לקולגות שלי בעסק.",
  },
  {
    img: chani,
    name: "חני אייזנבך",
    role: "גרפיקאית",
    stars: 5,
    emphasis: ["חוסכת לי המון זמן וכאב"],
    quote:
      "נהניתי מאוד מהתהליך העבודה איתך על דף האוטומציה. היית קשובה וסבלנית, וביצעת את כל התיקונים שביקשתי בסבלנות ובמקצועיות, עד שהגענו לתוצאה המושלמת. האוטומציה שבנית לי חוסכת לי המון זמן וכאב ראש ביומיום. תמר, את אלופה!",
  },
  {
    img: tene,
    name: "אסתי בראך",
    role: "טנא הפקות",
    stars: 5,
    logo: true,
    emphasis: ["לנדירה בשוק", "גורמת לקסם לקרות!", "אלופת העולמות"],
    quote:
      "תמר - מהירת הבנה! מקצועית! מעודכנת אונליין בכל הפיתוחים האחרונים! ומה שהופך אותה לנדירה בשוק.. - כי הרבה יותר מהידע - תמר מבינה את הצורך. יודעת לתת לו שם, ופשוט גורמת לקסם לקרות! וכל פעם שאני נתקעת עם בעיה. שאלה. היא מיד עונה: “תשאירי לי. אני מטפלת.” היא אלופת העולמות והחיבורים של מערכות ומימשקים!",
  },
  {
    img: shoshi,
    name: "שושי גבאי",
    role: "קופירייטרית",
    stars: 5,
    emphasis: ["ומחמם לידים מקסים"],
    quote:
      "תודה על הבוט המדהים, עושה את העבודה ומחמם לידים מקסים. תהליך הבנייה נעשה עם המון שיתוף ושירות אדיב ומושלם, שימת לב לפרטים וראש גדול.",
  },
  {
    name: "הדסה דויטשר",
    role: "",
    stars: 5,
    emphasis: ["כל מה שאת נוגעת בו- פשוט עובד", "והושעת אותי ברמות עם האוטומציה של הגישה"],
    quote:
      "תמר האלופה! האמת היא שחיכיתי לרגע לשפוך עליך את כל המחמאות... את פשוט מטורפת, מקצועיות שהיא ליגה. ידי זהב. כל מה שאת נוגעת בו- פשוט עובד 🤩 ומה שהכי הזוי- שזה שאת מבינה בכל כך הרבה דברים, פשוט לא סותר את האנושיות שלך, חוויה לעבוד איתך, פשוט כיף! והושעת אותי ברמות עם האוטומציה של הגישה, פשוט מטורףףףףףףףףףףףףף! יש לי עוד מלא מה לכתוב המשך יבוא אם אזכור...",
  },
];

/** Splits the quote around each phrase and wraps the matches in <strong>.
 *  Everything outside a match is rendered untouched. */
function emphasise(quote: string, phrases: string[] = []) {
  const found = phrases.filter((ph) => quote.includes(ph));
  if (!found.length) return quote;
  // Longest first, so a phrase contained in another cannot split it.
  const pattern = new RegExp(
    `(${found
      .sort((a, b) => b.length - a.length)
      .map((ph) => ph.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|")})`
  );
  return quote.split(pattern).map((part, i) =>
    found.includes(part) ? <strong key={i}>{part}</strong> : part
  );
}

/* one row of three at a time — the rest live behind the arrows */
const PER_VIEW = 3;
const PAGES = Math.max(1, ITEMS.length - PER_VIEW + 1);

export function Testimonials() {
  const [start, setStart] = useState(0);
  const visible = ITEMS.slice(start, start + PER_VIEW);

  return (
    <>
      <div className="tcgrid">
        {visible.map((t) => (
          <div className="card tc hoverable" key={t.name}>
            <div className={t.logo ? "avatar logo" : t.img ? "avatar" : "avatar initial"}>
              {t.img ? (
                <Image src={t.img} alt={t.name} width={68} height={68} />
              ) : (
                <span aria-hidden="true">{t.name.charAt(0)}</span>
              )}
            </div>
            <div className="n">{t.name}</div>
            {t.role && <div className="r">{t.role}</div>}
            <blockquote>{emphasise(t.quote, t.emphasis)}</blockquote>
            <div className="stars" aria-label={`${t.stars} כוכבים`}>
              {"★".repeat(t.stars)}
            </div>
          </div>
        ))}
      </div>

      {PAGES > 1 && (
        <div className="tcnav">
          <button
            type="button"
            className="prev"
            aria-label="הקודם"
            disabled={start === 0}
            onClick={() => setStart((s) => Math.max(0, s - 1))}
          >
            <Chevron />
          </button>
          <div className="tcdots" aria-hidden="true">
            {Array.from({ length: PAGES }, (_, i) => (
              <span key={i} className={i === start ? "on" : undefined} />
            ))}
          </div>
          <button
            type="button"
            aria-label="הבא"
            disabled={start >= PAGES - 1}
            onClick={() => setStart((s) => Math.min(PAGES - 1, s + 1))}
          >
            <Chevron />
          </button>
        </div>
      )}
    </>
  );
}

/* points inline-forward; .tcnav CSS mirrors it per direction and per button */
function Chevron() {
  return (
    <svg
      className="ico"
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M15 5 8 12l7 7" />
    </svg>
  );
}
