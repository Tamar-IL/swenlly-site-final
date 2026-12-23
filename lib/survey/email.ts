// The survey for people who only have email: they write to us, get the survey as
// an email, and answer by email too. Many of them cannot open a web page at all,
// so every answer in it is a mailto: link that opens a ready-made message, never
// a link to the site. This file builds that email and reads what comes back;
// app/api/survey/email/[key] is where the mail arrives.

import { SURVEY_OPTIONS } from "./options";

/** Where answers are sent: the mailbox whose incoming mail reaches the webhook. */
export const SURVEY_INBOX = process.env.SURVEY_INBOX_EMAIL || "info@swenlly.com";
const SITE = process.env.SITE_URL || "https://swenlly.com";

/** The number each option carries in the email. Fixed by id, not by position:
 *  emails already sent keep their numbers even if the list is reordered. */
const NUMBERS: Record<string, number> = {
  files: 1, quotes: 2, mailing: 3, secretary: 4, landing: 5, appointments: 6, other: 7,
};
const byNumber = (n: number) => SURVEY_OPTIONS.find((o) => NUMBERS[o.id] === n)?.id;

const ANSWER_SUBJECT = "הבחירה שלי בסקר";
const OTHER_LABEL = "הקונץ שהייתי רוצה:";
/** Anyone who writes these words asks to join the newsletter. The ready-made
 *  answer carries them too; whoever deletes that line is counted in the survey,
 *  but not added to any mailing list. */
const NEWS_WORDS = "קבלת דיוור";
const CONSENT = `אני מאשר/ת ${NEWS_WORDS} מסוונלי: טיפים ועדכונים במייל`;

function mailto(id: string, text: string): string {
  const first = id === "other" ? [OTHER_LABEL, "", ""] : [`אני רוצה: ${text}`, ""];
  const body = [...first, "שם:", "טלפון:", "", CONSENT].join("\r\n");
  return `mailto:${SURVEY_INBOX}?subject=${encodeURIComponent(`${ANSWER_SUBJECT}: ${NUMBERS[id]}`)}&amp;body=${encodeURIComponent(body)}`;
}

// ── The email ────────────────────────────────────────────────────────────────

export const SURVEY_EMAIL_SUBJECT = "איזו משימה בא לך לפטר?";

const FONT = "'Segoe UI','Segoe UI Hebrew',-apple-system,'Helvetica Neue',Tahoma,Arial,sans-serif";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Tables and inline styles only, and no picture carries any meaning: mail
 *  filters often block images, and Outlook ignores most CSS. */
export function surveyEmailHtml(): string {
  const p = (text: string, style = "") =>
    `<p style="margin:0;font-family:${FONT};font-size:16px;line-height:1.6;color:#d6d3cc;${style}">${text}</p>`;
  const options = SURVEY_OPTIONS.filter((o) => NUMBERS[o.id])
    .map((o) => {
      const href = mailto(o.id, o.text);
      const a = `href="${href}" style="display:block;text-decoration:none;font-family:${FONT};`;
      const other = o.id === "other";
      return `
      <tr><td style="padding:0 0 10px">
        <table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" bgcolor="#1a1b1a" style="background:#1a1b1a;border:1px solid ${other ? "#fbd62f" : "#343734"};border-radius:14px;border-collapse:separate">
          <tr>
            <td width="50" align="center" valign="middle"><a ${a}padding:16px 0;font-size:20px;font-weight:800;color:#fbd62f">${NUMBERS[o.id]}</a></td>
            <td align="right" valign="middle"><a ${a}padding:16px 0;font-size:16px;line-height:1.45;color:#ffffff;text-align:right">${esc(o.text)}</a></td>
            <td width="84" align="center" valign="middle" style="padding:0 10px"><a ${a}padding:9px 0;font-size:14px;font-weight:700;color:#10130c;background:#8cc63f;border-radius:99px;text-align:center">${other ? "לכתוב" : "לבחור"}</a></td>
          </tr>
        </table>
      </td></tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${SURVEY_EMAIL_SUBJECT}</title></head>
<body style="margin:0;padding:0;background:#0b0a0a" bgcolor="#0b0a0a">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">בוחרים משימה אחת, ונכנסים להגרלה. הכול כאן במייל.</div>
<table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0b0a0a" style="background:#0b0a0a">
<tr><td align="center" style="padding:32px 14px">
  <table role="presentation" dir="rtl" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;text-align:right">
    <tr><td style="padding:0 0 28px">
      <h1 style="margin:0;font-family:${FONT};font-size:38px;line-height:1.1;font-weight:900;color:#ffffff">דרושה: משימה<br>שנמאס לך ממנה</h1>
      ${p("מכתב הפיטורים מוכן. חסר רק שם המשימה.", "margin-top:12px;font-size:18px;font-weight:600;color:#e9e5dd")}
    </td></tr>
    <tr><td style="padding:0 0 22px">
      <h2 style="margin:0 0 10px;font-family:${FONT};font-size:29px;line-height:1.15;font-weight:900;color:#fbd62f">איזו משימה בא לך לפטר?</h2>
      ${p("זו שנדחית כל יום למחר.<br>זו שגונבת לך את הערב.<br>זו שרק המחשבה עליה מעייפת.")}
      ${p("בוחרים אחת, ונכנסים להגרלה.", "margin-top:16px;font-size:18px;font-weight:700;color:#ffffff")}
      ${p("לוחצים על הבחירה, נפתח מייל מוכן, ושולחים אותו. זהו.", "margin-top:2px")}
    </td></tr>
    <tr><td><table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0">${options}
    </table></td></tr>
    <tr><td style="padding:8px 0 28px">
      ${p("לא נפתח מייל? אפשר להשיב למייל הזה ולכתוב רק את המספר. אם בחרת 7, מוסיפים לידו כמה מילים על מה שהיית רוצה.", "font-size:15px")}
      ${p(`במייל שנפתח יש גם שורת אישור לקבל מאיתנו טיפים ועדכונים. לא מעוניינים? פשוט מוחקים אותה.`, "margin-top:8px;font-size:14px;color:#a19e97")}
    </td></tr>
    <tr><td style="padding:24px 0;border-top:1px solid #2b2d2b">
      <h3 style="margin:0 0 8px;font-family:${FONT};font-size:20px;font-weight:800;color:#ffffff">מה יוצא לך מזה</h3>
      ${p("את הקונץ שהכי הרבה בעלי עסקים יבקשו נפתח בפועל. כל מי שביקש אותו יקבל אותו <b style=\"color:#ffffff\">בחצי מהמחיר</b> שאפשר להשיג היום.")}
      ${p("ויש גם הגרלה: לאחד מהמשתתפים ניתן את הקונץ <b style=\"color:#a3d65c\">חינם לגמרי, לשנה שלמה.</b>", "margin-top:8px")}
    </td></tr>
    <tr><td align="center" style="padding:24px 0 0;border-top:1px solid #2b2d2b;text-align:center">
      <img src="${SITE}/brand/swenlly-logo-ai-white-email.png" alt="swenlly.AI" width="150" style="display:inline-block;width:150px;height:auto;border:0;color:#ffffff;font-family:${FONT};font-size:18px">
      ${p("סוונלי, מפתחים קונצים ממוחשבים ומערכות לעסקים.", "margin-top:10px;font-size:14px;color:#a19e97;text-align:center")}
      ${p("המייל נשלח אליך כי כתבת לנו.", "font-size:13px;color:#a19e97;text-align:center")}
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}

export function surveyEmailText(): string {
  return `דרושה: משימה שנמאס לך ממנה

איזו משימה בא לך לפטר?
משיבים למייל הזה עם המספר, ונכנסים להגרלה:

${SURVEY_OPTIONS.filter((o) => NUMBERS[o.id]).map((o) => `${NUMBERS[o.id]}. ${o.text}`).join("\n")}

אם בחרת 7, אפשר להוסיף לידו כמה מילים על מה שהיית רוצה.`;
}

// ── Reading what comes back ──────────────────────────────────────────────────

export type InboundMail = { email: string; subject: string; text: string };

export type MailIntent =
  | { kind: "ignore" }
  | { kind: "request" }
  | { kind: "answer"; choice: string; other?: string; name?: string; phone?: string; consent: boolean };

function htmlToText(html: string): string {
  return html
    .slice(0, 200_000)
    .split(/<blockquote|<div[^<>]{0,200}(?:gmail_quote|divRplyFwdMsg)/i)[0]
    .replace(/<(style|script|head|title)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/[\r\n]+/g, " ")
    .replace(/<br[^<>]*>|<\/(?:p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^<>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&");
}

/** The message as scripts/zoho-survey-mail.deluge sends it. The field names are
 *  those of Zoho's own outgoing webhook, so either one works. */
export function readZohoMail(raw: unknown): InboundMail | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  const str = (k: string) => (typeof m[k] === "string" ? (m[k] as string) : "");
  const email = str("fromAddress").match(/[^\s<>"&;,]+@[^\s<>"&;,]+\.[^\s<>"&;,]+/)?.[0]?.toLowerCase();
  if (!email || email.length > 160) return null;
  const text = (str("html") ? htmlToText(str("html")) : str("summary").slice(0, 20_000))
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "") // direction marks mail apps add
    .replace(/\u00a0/g, " ");
  return { email, subject: str("subject").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, 300), text };
}

const QUOTE_START = /^\s*(?:>|-{2,}.*(?:Original|Forwarded|מקור)|_{5,}|(?:From|מאת)\s*:|(?:On|בתאריך|ביום)\s.{5,200}(?:wrote|כתב|מאת)|.{5,200}(?:wrote|כתב|כתבה|כתב\/ה)\s*:\s*$)/i;

/** Only what this person wrote, without the message they replied to. */
function ownLines(text: string): string[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const cut = lines.findIndex((l) => QUOTE_START.test(l));
  return cut < 0 ? lines : lines.slice(0, cut);
}

const AUTOMATIC = /^(?:mailer-daemon|postmaster|bounces?|no-?reply|do-?not-?reply)\b|@(?:[^@]+\.)?swenlly\.com$/i;
const AUTO_SUBJECT = /automatic reply|auto(?:matic)?[- ]?(?:reply|response)|out of office|undeliver|delivery (?:status|failure)|תשובה אוטומטית|מענה אוטומטי|מחוץ למשרד/i;
const REPLY = /^\s*(?:re|תשובה|השב)\s*:/i;
const FORWARD = /^\s*(?:fwd?|הועבר)\s*:/i;

/** Did this person themselves ask for the newsletter, here or in the subject?
 *  "לא מעוניין בקבלת דיוור" is the opposite of asking. */
export function wantsNews(m: InboundMail): boolean {
  if (AUTOMATIC.test(m.email) || AUTO_SUBJECT.test(m.subject) || FORWARD.test(m.subject)) return false;
  const said = [m.subject, ...ownLines(m.text)].map((l) => l.replace(/\s+/g, " ")).filter((l) => l.includes(NEWS_WORDS));
  return said.length > 0 && !said.some((l) => /(?:^|[\s,.])(?:לא|בלי|ללא|אל)\s|הסר|להסיר|הפסק|להפסיק|ביטול|לבטל/.test(l));
}

/** What does this message want? Anything unclear is left for a person to read:
 *  a wrong automatic answer to a customer is worse than none. */
export function readIntent(m: InboundMail): MailIntent {
  if (AUTOMATIC.test(m.email) || AUTO_SUBJECT.test(m.subject) || FORWARD.test(m.subject)) return { kind: "ignore" };
  const lines = ownLines(m.text);
  const field = (label: string) => lines.find((l) => l.startsWith(label))?.slice(label.length).trim() || undefined;

  // The ready-made message from one of the email's buttons.
  const n = m.subject.match(new RegExp(`${ANSWER_SUBJECT}\\s*:\\s*([1-9])(?!\\d)`))?.[1];
  if (n && !REPLY.test(m.subject)) {
    const choice = byNumber(Number(n));
    if (!choice) return { kind: "ignore" };
    let other: string | undefined;
    if (choice === "other") {
      const from = lines.findIndex((l) => l.startsWith(OTHER_LABEL));
      const rest = from < 0 ? lines : [lines[from].slice(OTHER_LABEL.length), ...lines.slice(from + 1)];
      const end = rest.findIndex((l) => /^(?:שם|טלפון)\s*:/.test(l) || l.includes(NEWS_WORDS));
      other = (end < 0 ? rest : rest.slice(0, end)).join("\n").trim().slice(0, 500) || undefined;
    }
    const phone = field("טלפון:");
    return {
      kind: "answer",
      choice,
      other,
      name: field("שם:")?.slice(0, 120),
      phone: phone && /^[-+0-9()\s]{7,30}$/.test(phone) ? phone : undefined,
      consent: wantsNews(m),
    };
  }

  // A reply to the survey email with just a number.
  if (REPLY.test(m.subject)) {
    if (!m.subject.includes(SURVEY_EMAIL_SUBJECT)) return { kind: "ignore" };
    const own = lines.filter(Boolean);
    const hit = own[0]?.match(/^([1-7])(?:[\s.,:)–-]+(.*))?$/);
    const choice = hit && byNumber(Number(hit[1]));
    if (!hit || !choice) return { kind: "ignore" };
    if (choice === "other") {
      return { kind: "answer", choice, other: [hit[2] || "", ...own.slice(1)].join("\n").trim().slice(0, 500) || undefined, consent: false };
    }
    // "2 שאלות" is a question, not a vote.
    return hit[2] ? { kind: "ignore" } : { kind: "answer", choice, consent: false };
  }

  // "הגעתי דרך הפרסום של …" is the subject the ads' own links fill in.
  return /סקר|לפטר|משימה|הגעתי דרך/.test(m.subject) ? { kind: "request" } : { kind: "ignore" };
}
