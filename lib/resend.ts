// Resend email adapter. Gracefully no-ops (logs) when RESEND_API_KEY is absent.

import type { Booking } from "./bookings-store";
import { buildIcs } from "./ics";
import { SLOT_MINUTES } from "./availability";
import { TZ, formatSlot, fromWall } from "./time";

const SITE = process.env.SITE_URL || "https://swenlly.com";

const FROM = "swenlly <no-reply@swenlly.com>";
const REPLY_TO = "info@swenlly.com";
const NOTIFY = process.env.NOTIFY_EMAIL || "info@swenlly.com";

async function send(payload: Record<string, unknown>): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn("[resend] RESEND_API_KEY not set — email skipped", payload);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.error("[resend] send failed", res.status, await res.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error("[resend] send error", err);
    return false;
  }
}

function esc(s: string): string {
  return String(s).replace(/[<>&]/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[ch]!));
}

export function notifyLead(f: { name: string; phone: string; email?: string; message?: string; source: string }) {
  return send({
    from: FROM,
    to: NOTIFY,
    reply_to: f.email || REPLY_TO,
    subject: `ליד חדש מהאתר · ${esc(f.name)}`,
    html: `<div dir="rtl" style="font-family:Arial">
      <h2>ליד חדש</h2>
      <p><b>שם:</b> ${esc(f.name)}</p>
      <p><b>טלפון:</b> ${esc(f.phone)}</p>
      <p><b>אימייל:</b> ${esc(f.email || "-")}</p>
      <p><b>מקור:</b> ${esc(f.source)}</p>
      <p><b>הודעה:</b><br>${esc(f.message || "-")}</p>
    </div>`,
  });
}

// ── Booking emails ───────────────────────────────────────────────────────────


/* The palette, taken from the newsletter Tamar already sends, so a booking
   confirmation looks like it came from the same place as everything else:
   near-white paper inside a soft blue-grey border, a deep navy for headings,
   links and buttons, and the pale green panel the body sits in. */
const NAVY = "#2b3a55";
const PAPER = "#fdfdfd";
const EDGE = "#d9e4ec";
const PANEL = "#f1f8e9";
const PANEL_EDGE = "#dcefd4";
const TEXT = "#2c2c2c";
const MUTED = "#666666";
const LINE = PANEL_EDGE;
const INK = NAVY;
const GREEN_INK = NAVY;
/* Only the agent-transcript email still needs a neutral surface, for the side of
   the conversation that is not the visitor's. */
const WASH = "#F3F4F2";

/* The newsletter's own stack, with the Hebrew fallbacks kept behind it: Segoe UI
   does not exist on an iPhone, and without them Hebrew there lands on Arial. */
const FONT = "'Segoe UI','Segoe UI Hebrew',-apple-system,'Helvetica Neue',Tahoma,Arial,sans-serif";

/* Absolute — an email has no origin to resolve a relative path against. The ink
   wordmark rather than the white one: there is no dark band behind it any more,
   and white letters on warm paper are no letters at all. */
const LOGO = `${SITE}/brand/swenlly-wordmark-ink-email.png`;

/**
 * The wrapper every email shares, built to the newsletter's own layout: logo and
 * title centred at the top, the message in the pale green panel, and a centred
 * footer that answers questions, offers the list and signs off.
 *
 * Tables rather than flex or grid, because Outlook renders neither — the
 * newsletter gets away with plain divs, but a max-width div is not honoured in
 * older Outlook and these have to land everywhere.
 * `preheader` is the grey line inboxes show next to the subject; without one
 * they scrape the first words of the body, which here would be a date.
 */
function shell(title: string, body: string, preheader = ""): string {
  return `<div dir="rtl" style="margin:0;padding:0;background:#ffffff">
  ${
    preheader
      ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>`
      : ""
  }
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;padding:24px 12px">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:${PAPER};border:1px solid ${EDGE};border-radius:14px;font-family:${FONT};color:${TEXT};box-shadow:0 6px 20px rgba(0,0,0,0.05)">
        <tr><td style="padding:30px">

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr><td align="center" style="padding-bottom:10px">
              <img src="${LOGO}" alt="swenlly" width="230" height="64"
                   style="display:block;width:230px;height:auto;border:0;outline:none;text-decoration:none">
            </td></tr>
            <tr><td align="center" style="padding-bottom:15px">
              <h2 style="color:${NAVY};margin:0;font-size:26px;line-height:1.25;font-family:${FONT};font-weight:600">${esc(title)}</h2>
            </td></tr>
          </table>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PANEL};border:1px solid ${PANEL_EDGE};border-radius:12px">
            <tr><td style="padding:26px;font-size:14px;line-height:1.8;font-family:${FONT};color:${TEXT};text-align:right">
              ${body}
            </td></tr>
          </table>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:30px">
            <tr><td align="center" style="font-size:14px;color:${MUTED};font-family:${FONT}">
              <p style="margin:0 0 10px">אם יש לך שאלות אפשר להשיב למייל הזה ואענה בשמחה.</p>
              <p style="margin:0 0 14px">
                <a href="${SITE}/he#newsletter" style="color:${NAVY};text-decoration:none;font-weight:bold">הצטרפות לקבלת טיפים ומתנות מסוונלי</a>
              </p>
              <strong style="color:${NAVY}">Swenlly Automation</strong><br>
              <a href="${SITE}" dir="ltr" style="color:${MUTED};font-size:12.5px;unicode-bidi:isolate;direction:ltr;display:inline-block">${SITE.replace(/^https?:\/\//, "")}</a>
            </td></tr>
          </table>

        </td></tr>
      </table>
    </td></tr>
  </table>
</div>`;
}

/** A button. `<a>` styled as one — email clients do not run buttons. The
 *  newsletter's: navy fill, white text, eight-pixel corners. */
function button(label: string, href: string, kind: "solid" | "ghost" = "solid"): string {
  const style =
    kind === "solid"
      ? `background:${NAVY};color:#ffffff;border:1px solid ${NAVY}`
      : `background:#ffffff;color:${NAVY};border:1px solid ${EDGE}`;
  return `<a href="${esc(href)}" style="display:inline-block;${style};text-decoration:none;font-size:15px;padding:14px 28px;border-radius:8px;font-family:${FONT}">${esc(label)}</a>`;
}

/** A button on its own centred line, which is where every call to action in
 *  these emails belongs. */
function buttonRow(inner: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-top:22px">
    <tr><td align="center">${inner}</td></tr>
  </table>`;
}

function row(label: string, value: string): string {
  return `<tr>
    <td style="padding:7px 0;font-size:13px;color:${MUTED};white-space:nowrap;vertical-align:top;font-family:${FONT}">${esc(label)}</td>
    <td style="padding:7px 0 7px 14px;font-size:14.5px;color:${TEXT};vertical-align:top;font-family:${FONT}">${esc(value)}</td>
  </tr>`;
}

function link(label: string, url: string): string {
  return `<tr>
    <td style="padding:7px 0;font-size:13px;color:${MUTED};white-space:nowrap;vertical-align:top;font-family:${FONT}">${esc(label)}</td>
    <td style="padding:7px 0 7px 14px;font-size:14px;vertical-align:top;font-family:${FONT}"><a href="${esc(url)}" style="color:${GREEN_INK};word-break:break-all">${esc(url)}</a></td>
  </tr>`;
}

/** The meeting, as a person would say it: "יום שני, 12 באוקטובר" and "13:30",
 *  not "12.10.2026, 13:30 (שעון ישראל)". */
function when(b: Booking): { day: string; time: string } {
  const d = new Date(b.slotISO);
  return {
    day: new Intl.DateTimeFormat("he-IL", {
      timeZone: TZ, weekday: "long", day: "numeric", month: "long",
    }).format(d),
    time: new Intl.DateTimeFormat("he-IL", {
      timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false,
    }).format(d),
  };
}

/**
 * The previous time of a moved meeting is stored as the printed label it had
 * ("יום ראשון, 11.10.2026, 11:00 (שעון ישראל)"), not as an instant. Read it back
 * into the same spoken form as everything else in the message; anything that
 * does not parse is shown as it was rather than dropped.
 */
function spokenLabel(label: string): string {
  const m = label.match(/(\d{1,2})\.(\d{1,2})\.(\d{4}),?\s*(\d{1,2}):(\d{2})/);
  if (!m) return label;
  const [, d, mo, y, h, mi] = m.map(Number) as unknown as number[];
  const at = fromWall(y, mo, d, h, mi);
  const w = when({ slotISO: at.toISOString() } as Booking);
  return `${w.day}, ${w.time}`;
}

/**
 * When, how long, and where — at the size everything else is.
 *
 * Between a label/value table that reads as a receipt and a date set 40px tall
 * that shouts, this is the quiet version: the same three facts on three lines,
 * hairlines above and below, nothing enlarged and nothing filled in.
 */
function whenCard(b: Booking): string {
  const w = when(b);
  const where = b.meetLink ? "Google Meet" : "נשלח קישור לפני המועד";
  const line = (label: string, value: string) => `<tr>
    <td style="padding:9px 0;font-family:${FONT};font-size:14px;color:${MUTED};white-space:nowrap;width:62px;vertical-align:top">${esc(label)}</td>
    <td style="padding:9px 0;font-family:${FONT};font-size:14px;color:${TEXT};vertical-align:top;font-weight:600">${esc(value)}</td>
  </tr>`;
  return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;border-top:1px solid ${LINE};border-bottom:1px solid ${LINE};margin:20px 0 0">
    ${line("מועד", `${w.day}, ${w.time}`)}
    ${line("משך", `${SLOT_MINUTES} דקות`)}
    ${line("איפה", where)}
    ${b.category ? line("נושא", b.category) : ""}
  </table>`;
}

/**
 * A bold line and the sentence under it — the newsletter's own way of breaking
 * up a message ("שאלה: … / תשובה: …"), so a longer email still reads in short
 * pieces rather than as one block.
 */
function section(title: string, text: string): string {
  return `<p style="margin:22px 0 0;font-family:${FONT};font-size:14px;line-height:1.8;color:${TEXT}"><strong style="color:${NAVY}">${title}</strong><br>${text}</p>`;
}

/**
 * Google Calendar's own add-an-event link. The .ics attachment already does
 * this for Outlook and Apple Mail; Gmail on a phone shows an attachment as a
 * file to download rather than a button, so this is the one-tap version there.
 */
function googleCalendarUrl(b: Booking): string {
  const start = new Date(b.slotISO);
  const end = new Date(start.getTime() + SLOT_MINUTES * 60_000);
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: "שיחה עם סוונלי",
    dates: `${stamp(start)}/${stamp(end)}`,
    details: b.meetLink ? `קישור לשיחה: ${b.meetLink}` : "קישור לשיחה יישלח לפני המועד.",
    location: b.meetLink || "Google Meet",
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

/** A plain paragraph in the body's voice. */
function p(text: string, muted = false): string {
  return `<p style="margin:18px 0 0;font-family:${FONT};font-size:14px;line-height:1.8;color:${muted ? MUTED : TEXT}">${text}</p>`;
}

/** How every message to a client ends. A name at the bottom is most of what
 *  separates a note from a notification. */
function signoff(): string {
  return `<p style="margin:24px 0 0;font-family:${FONT};font-size:14px;line-height:1.8;color:${TEXT}">נתראה,<br><span style="font-weight:600">סוונלי</span></p>`;
}

function details(b: Booking): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;border-top:1px solid ${LINE};border-bottom:1px solid ${LINE};margin:4px 0 2px">` + [
    row("מועד", b.slotLabel),
    row("משך", `${SLOT_MINUTES} דקות`),
    b.meetLink ? link("קישור לפגישה (Google Meet)", b.meetLink) : "",
    row("שם העסק", b.business),
    b.field ? row("תחום", b.field) : "",
    b.category ? row("במה מדובר", b.category) : "",
    row("נושא השיחה", b.topic),
    row("איש קשר", `${b.name} · ${b.phone} · ${b.email}`),
  ].join("") + `</table>`;
}

/** Where the client goes to move or cancel. The token IS the authorisation, so
 *  it only ever travels to the address that booked the meeting — and to us. */
export function manageUrl(b: Booking): string {
  const locale = b.locale === "en" ? "en" : "he";
  return `${SITE}/${locale}/booking/manage?t=${encodeURIComponent(b.token)}`;
}

function manageButtons(b: Booking): string {
  const url = manageUrl(b);
  return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-top:18px">
    <tr><td align="center">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="padding-inline-end:10px">${button("שינוי מועד", `${url}&a=move`)}</td>
        <td>${button("ביטול הפגישה", `${url}&a=cancel`, "ghost")}</td>
      </tr></table>
    </td></tr>
  </table>
  <p style="margin:12px 0 0;font-size:12px;color:${MUTED};font-family:${FONT};text-align:center">הקישורים אישיים, עדיף לא להעביר אותם הלאה.</p>`;
}

function icsAttachment(b: Booking) {
  const ics = buildIcs({
    uid: `${Date.parse(b.slotISO)}-${b.email}@swenlly.com`,
    start: new Date(b.slotISO),
    minutes: SLOT_MINUTES,
    title: `שיחת ייעוץ · סוונלי ו${b.business || b.name}`,
    description: b.topic || "שיחת ייעוץ",
    organizerEmail: NOTIFY,
    attendeeEmail: b.email,
    meetLink: b.meetLink,
  });
  return {
    filename: "swenlly-meeting.ics",
    content: Buffer.from(ics, "utf8").toString("base64"),
    content_type: "text/calendar; method=REQUEST",
  };
}

/** Confirmation to the client, with the meeting as a calendar invite. */
export function sendBookingConfirmation(b: Booking): Promise<boolean> {
  const w = when(b);
  // Neutral Hebrew throughout: these go to clients, not to Tamar, and a client
  // is as likely to be a man as a woman. Infinitives and "אפשר" instead of
  // second-person verbs, which in Hebrew have to pick a gender.
  return send({
    from: FROM,
    to: b.email,
    reply_to: REPLY_TO,
    subject: `השיחה נקבעה · ${w.day}, ${w.time}`,
    html: shell(
      "השיחה נקבעה",
      `${p(`היי ${esc(b.name)}, שמחנו לקבל את הפנייה, שמרנו לך מקום ביומן.`)}
       ${whenCard(b)}
       ${b.meetLink ? buttonRow(button("להצטרף לשיחה", b.meetLink)) : ""}
       <p style="margin:12px 0 0;font-family:${FONT};font-size:13px;color:${MUTED};text-align:center">
         <a href="${esc(googleCalendarUrl(b))}" style="color:${NAVY}">הוספה ליומן גוגל</a>
         · ההזמנה ליומן מצורפת גם למייל הזה
       </p>
       ${section(
         "מה יקרה בשיחה?",
         "נכיר את העסק, נבין איפה הולך הכי הרבה זמן, ונצא עם כיוון ברור מאיפה כדאי להתחיל. בלי מצגות ובלי התחייבות."
       )}
       ${section(
         "איך כדאי להתכונן?",
         "לא צריך להכין שום דבר טכני. מספיק לחשוב על משימה אחת שחוזרת על עצמה כל יום ולוקחת יותר מדי זמן. משם בדרך כלל מתחילים."
       )}
       ${section(
         "ואם משהו ישתנה?",
         "אפשר להזיז או לבטל בלחיצה, בלי להתכתב איתנו. נשלח גם תזכורת שעה לפני, כך שאין צורך לזכור."
       )}
       ${manageButtons(b)}
       ${signoff()}`,
      `${w.day}, ${w.time} · ${SLOT_MINUTES} דקות`
    ),
    attachments: [icsAttachment(b)],
  });
}

/** The internal copy: same details, plus the AI brief and links to read up. */
export function sendBookingBrief(
  b: Booking,
  brief: string | null,
  links: { label: string; url: string }[]
): Promise<boolean> {
  const briefHtml = brief
    ? `<h3 style="margin:24px 0 8px;font-size:15px;color:${TEXT}">תדריך לקראת השיחה</h3>
       <div style="font-size:14px;line-height:1.75;color:${TEXT};white-space:pre-wrap">${esc(brief)}</div>`
    : `<p style="margin-top:20px;font-size:13px;color:${MUTED}">אין תדריך AI — לא מוגדר מפתח LLM בשרת.</p>`;
  const linksHtml = links.length
    ? `<h3 style="margin:24px 0 8px;font-size:15px;color:${TEXT}">ללמוד על העסק והתחום</h3>
       <ul style="padding-inline-start:18px;margin:0;font-size:14px;line-height:1.9">
       ${links.map((l) => `<li><a href="${esc(l.url)}" style="color:${GREEN_INK}">${esc(l.label)}</a></li>`).join("")}
       </ul>`
    : "";
  return send({
    from: FROM,
    to: NOTIFY,
    reply_to: b.email || REPLY_TO,
    subject: `פגישה נקבעה · ${esc(b.business || b.name)} · ${esc(b.slotLabel)}`,
    html: shell(
      "פגישה חדשה ביומן",
      `${details(b)}
       ${row("נקבע דרך", b.source === "agent" ? "הסוכן החכם" : "טופס האתר")}
       ${link("ניהול הפגישה (שינוי מועד / ביטול)", manageUrl(b))}
       ${briefHtml}
       ${linksHtml}`
    ),
    attachments: [icsAttachment(b)],
  });
}

/** The hour-before reminder. The client gets a nudge; we get the brief again,
 *  because by then we have forgotten who this is. */
export function sendReminder(b: Booking, to: "client" | "owner"): Promise<boolean> {
  const w = when(b);
  const forClient = to === "client";
  return send({
    from: FROM,
    to: forClient ? b.email : NOTIFY,
    reply_to: forClient ? REPLY_TO : b.email || REPLY_TO,
    subject: forClient
      ? `תזכורת · השיחה שלנו בעוד שעה, ${w.time}`
      : `תזכורת · ${esc(b.business || b.name)} בעוד שעה · ${esc(b.slotLabel)}`,
    html: forClient
      ? shell(
          "תזכורת לשיחה",
          `${p(`היי ${esc(b.name)}, רק מזכירים, אנחנו נפגשים בעוד כשעה.`)}
           <div style="height:18px"></div>
           ${whenCard(b)}
           ${b.meetLink ? buttonRow(button("להצטרף לשיחה", b.meetLink)) : ""}
           ${p("כדאי להיכנס דקה או שתיים לפני, כדי לוודא שהמצלמה והמיקרופון עובדים.", true)}
           ${p("אם צץ משהו ברגע האחרון, אפשר להזיז את הפגישה גם עכשיו:", true)}
           ${manageButtons(b)}
           ${signoff()}`,
          `${w.day}, ${w.time}`
        )
      : shell(
          "פגישה בעוד שעה",
          `${p(`פגישה עם ${esc(b.business || b.name)} בעוד כשעה.`)}${details(b)}${link("ניהול הפגישה", manageUrl(b))}`
        ),
  });
}

export async function sendRescheduled(b: Booking): Promise<boolean> {
  const was = b.movedFrom
    ? `<p style="margin:12px 0 0;font-family:${FONT};font-size:13px;color:${MUTED};text-align:center">במקום ${esc(spokenLabel(b.movedFrom))}</p>`
    : "";
  const client = send({
    from: FROM,
    to: b.email,
    reply_to: REPLY_TO,
    subject: `המועד עודכן · ${when(b).day}, ${when(b).time}`,
    html: shell(
      "המועד עודכן",
      `${p(`היי ${esc(b.name)}, שינינו את המועד. זה החדש:`)}
       <div style="height:18px"></div>
       ${whenCard(b)}${was}
       ${b.meetLink ? buttonRow(button("להצטרף לשיחה", b.meetLink)) : ""}
       ${p(
         b.meetLink
           ? "קישור השיחה לא השתנה, אותו קישור עובד גם במועד החדש, והתזכורת תגיע שעה לפני."
           : "התזכורת תגיע שעה לפני המועד החדש.",
         true
       )}
       ${p("אם צריך לשנות שוב, בבקשה, בלי להתכתב:", true)}
       ${manageButtons(b)}
       ${signoff()}`,
      `${when(b).day}, ${when(b).time}`
    ),
    attachments: [icsAttachment(b)],
  });
  const owner = send({
    from: FROM,
    to: NOTIFY,
    reply_to: b.email || REPLY_TO,
    subject: `מועד עודכן · ${esc(b.business || b.name)} · ${esc(b.slotLabel)}`,
    html: shell("מועד עודכן", `${details(b)}${was}${link("ניהול הפגישה", manageUrl(b))}`),
    attachments: [icsAttachment(b)],
  });
  const [a, c] = await Promise.all([client, owner]);
  return a || c;
}

/** Both sides, after a meeting was cancelled. */
export async function sendCancelled(b: Booking): Promise<boolean> {
  const client = send({
    from: FROM,
    to: b.email,
    reply_to: REPLY_TO,
    subject: `השיחה בוטלה · ${when(b).day}, ${when(b).time}`,
    html: shell(
      "השיחה בוטלה",
      `${p(`היי ${esc(b.name)}, ביטלנו את הפגישה שהייתה ב${esc(when(b).day)} ב־${esc(when(b).time)}. לא נשלח יותר תזכורות.`)}
       ${p("כשיתאים לקבוע מועד אחר, אנחנו כאן, בלי שום לחץ:", true)}
       ${buttonRow(button("לקבוע מועד חדש", `${SITE}/${b.locale === "en" ? "en" : "he"}/booking`))}
       ${signoff()}`
    ),
  });
  const owner = send({
    from: FROM,
    to: NOTIFY,
    reply_to: b.email || REPLY_TO,
    subject: `פגישה בוטלה · ${esc(b.business || b.name)} · ${esc(b.slotLabel)}`,
    html: shell("פגישה בוטלה", details(b)),
  });
  const [a, c] = await Promise.all([client, owner]);
  return a || c;
}

// ── Agent transcripts ────────────────────────────────────────────────────────

/**
 * One conversation with the site's agent, sent to the inbox once the person
 * stops typing.
 *
 * Laid out as bubbles rather than a `role: content` dump: these get read while
 * deciding whether to call someone back, and who said what has to be obvious at
 * a glance. Visitor bubbles sit on the reading edge, the agent's on the other,
 * the same way round as the widget on the site.
 */
export function sendAgentTranscript(t: {
  sessionId: string;
  locale: string;
  turns: { role: "user" | "assistant"; content: string }[];
  startedAt: number;
  lastAt: number;
}): Promise<boolean> {
  // Always in Hebrew: the recipient is us, whatever language the visitor chose.
  // Which language they chose is itself worth knowing, so it gets a row.
  const started = formatSlot(new Date(t.startedAt), "he");
  const minutes = Math.max(1, Math.round((t.lastAt - t.startedAt) / 60000));
  const asked = t.turns.filter((m) => m.role === "user").length;

  const bubbles = t.turns
    .map((m) => {
      const visitor = m.role === "user";
      const who = visitor ? "המבקר/ת" : "הסוכן";
      // A visitor bubble is the one worth reading twice, so it gets the ink.
      const bg = visitor ? INK : WASH;
      const fg = visitor ? "#ffffff" : TEXT;
      const border = visitor ? INK : LINE;
      const align = visitor ? "right" : "left";
      // Newlines are the only formatting the chat carries through.
      const text = esc(m.content).replace(/\n/g, "<br>");
      return `<tr><td align="${align}" style="padding:5px 0">
        <table role="presentation" cellpadding="0" cellspacing="0" style="max-width:420px">
          <tr><td style="padding:0 2px 3px;font-size:11px;color:${MUTED}" align="${align}">${who}</td></tr>
          <tr><td dir="auto" style="background:${bg};color:${fg};border:1px solid ${border};border-radius:14px;padding:11px 14px;font-size:14px;line-height:1.7">${text}</td></tr>
        </table>
      </td></tr>`;
    })
    .join("");

  const length =
    `${minutes === 1 ? "דקה" : `${minutes} דקות`} · ` +
    `${t.turns.length} הודעות`;

  const meta = `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;border-top:1px solid ${LINE};border-bottom:1px solid ${LINE};margin:0 0 16px">
    ${row("התחילה", started)}
    ${row("אורך", length)}
    ${row("שפה", t.locale === "en" ? "אנגלית" : "עברית")}
    ${row("מזהה שיחה", t.sessionId)}
  </table>`;

  return send({
    from: FROM,
    to: NOTIFY,
    reply_to: REPLY_TO,
    subject: `שיחה עם הסוכן באתר · ${asked} ${asked === 1 ? "שאלה" : "שאלות"}`,
    html: shell(
      "שיחה עם הסוכן באתר",
      meta +
        `<table role="presentation" cellpadding="0" cellspacing="0" width="100%">${bubbles}</table>` +
        `<p style="margin:18px 0 0;font-size:12px;line-height:1.7;color:${MUTED}">נשלח אחרי שהשיחה נרגעה. פרטי קשר מופיעים כאן רק אם המבקר/ת הקלידו אותם.</p>`,
      t.turns.find((m) => m.role === "user")?.content.slice(0, 120) || ""
    ),
  });
}

// ── Business survey ("סקר העסקים") ──────────────────────────────────────────

/** Every finished answer is mailed here, subject "new submission". */
const SURVEY_NOTIFY = process.env.SURVEY_NOTIFY_EMAIL || "swenlly123@gmail.com";
/** The daily visitors report. */
const SURVEY_REPORT_TO = process.env.SURVEY_REPORT_EMAIL || "tamar@swenlly.com";

export function notifySurveySubmission(f: {
  name?: string;
  email: string;
  phone?: string;
  choice: string;
  message?: string;
  mailerlite: boolean;
}): Promise<boolean> {
  return send({
    from: FROM,
    to: SURVEY_NOTIFY,
    reply_to: f.email,
    subject: "new submission",
    html: shell(
      "תשובה חדשה בסקר העסקים",
      `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse">
        ${row("הבחירה", f.choice)}
        ${row("שם", f.name || "-")}
        ${row("אימייל", f.email)}
        ${row("טלפון", f.phone || "-")}
        ${row("הודעה", f.message || "-")}
        ${row("MailerLite", f.mailerlite ? "נוסף/ה לקבוצת הסקר" : "⚠ לא נוסף/ה — צריך להוסיף ידנית")}
      </table>`,
      f.choice
    ),
  });
}

/**
 * The participant's confirmation, in the plain card style Tamar picked (the
 * file-sharing email): white card, thin black border, centred text, one black
 * pill button, a rule and an "automatically sent" line — with the logo on top.
 */
function cardEmail(body: string, button: { label: string; url: string } | null, preheader: string): string {
  const F = "Arial,'Segoe UI',Tahoma,sans-serif";
  return `<div dir="rtl" style="margin:0;padding:0;background:#ffffff">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;padding:28px 12px">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #111111;border-radius:16px;border-collapse:separate;font-family:${F};color:#111111">
        <tr><td align="center" style="padding:34px 28px 30px">
          <img src="${LOGO}" alt="swenlly" width="170" style="display:block;width:170px;height:auto;border:0;margin:0 auto 26px">
          ${body}
          ${
            button
              ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px auto 0"><tr>
                  <td align="center" bgcolor="#000000" style="border-radius:999px">
                    <a href="${esc(button.url)}" style="display:inline-block;padding:16px 46px;font-family:${F};font-size:17px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:999px">${esc(button.label)}</a>
                  </td></tr></table>`
              : ""
          }
        </td></tr>
        <tr><td style="border-top:1px solid #111111;padding:18px 20px;text-align:center;font-size:14px;color:#555555;font-family:${F}">
          נשלח אוטומטית על ידי <a href="${SITE}/he" style="color:#111111;text-decoration:underline">swenlly</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</div>`;
}

export function sendSurveyThanks(f: { name?: string; email: string }): Promise<boolean> {
  const first = f.name?.trim().split(/\s+/)[0];
  const hello = `שלום ${first ? esc(first) : "לך"},`;
  const p = "margin:0 0 10px;font-size:17px;line-height:1.7;color:#111111";
  return send({
    from: FROM,
    to: f.email,
    reply_to: REPLY_TO,
    subject: "קיבלנו את הבחירה שלך בסקר",
    html: cardEmail(
      `<p style="margin:0 0 16px;font-size:24px;line-height:1.4;color:#111111">${hello}</p>
       <p style="${p}">קיבלנו את הבחירה שלך בסקר.</p>
       <p style="${p}">בעזרת ה' נעדכן הלאה בתוצאות ובזוכה.</p>
       <p style="margin:16px 0 0;font-size:17px;line-height:1.7;color:#111111">נדבר בהמשך,<br><b>סוונלי</b></p>`,
      { label: "להכיר את סוונלי", url: `${SITE}/he/services` },
      "קיבלנו את הבחירה שלך בסקר"
    ),
  });
}

export function sendSurveyReport(subject: string, bodyHtml: string): Promise<boolean> {
  return send({
    from: FROM,
    to: SURVEY_REPORT_TO,
    reply_to: REPLY_TO,
    subject,
    html: shell("דוח יומי · סקר העסקים", bodyHtml, subject),
  });
}

/** Re-exported for the report builder, which shares the email's look. */
export const surveyEmailBits = { esc, row, NAVY, MUTED, LINE, FONT };
