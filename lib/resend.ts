// Resend email adapter. Gracefully no-ops (logs) when RESEND_API_KEY is absent.

import type { Booking } from "./bookings-store";
import { buildIcs } from "./ics";
import { SLOT_MINUTES } from "./availability";
import { TZ, formatSlot } from "./time";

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


/* The brand palette, as the emails can use it. These are read by a person who
   has just agreed to meet a stranger, so the whole thing is warm paper and soft
   peach rather than the site's black — a dark masthead made every one of them
   look like it came from a system rather than from us. */
const INK = "#1A1A1A";
const GREEN = "#94C93D";
const GREEN_INK = "#3f5a17";
const PAPER = "#ffffff";
/* The page behind the card: warm, not grey. */
const WASH = "#FBF5F0";
const LINE = "#F0E4DB";
const MUTED = "#8C8178";
const TEXT = "#2A2320";
/* The site's own accent, Peaceful Peach, and the ink that stays readable on it. */
const PEACH = "#FFDDCD";
const PEACH_EDGE = "#F6D5C2";
/* The card the date sits in — lighter than the buttons, so it reads as paper. */
const PEACH_SOFT = "#FFF2EA";
const PEACH_INK = "#4A2616";

/* Segoe UI first: it is what Outlook and Windows Mail render Hebrew in anyway,
   and asking for it by name stops those clients falling back to something
   narrower. Tahoma is the old Windows Hebrew face, Arial the last resort. */
const FONT = "'Segoe UI','Segoe UI Hebrew',-apple-system,'Helvetica Neue',Tahoma,Arial,sans-serif";

/* Absolute — an email has no origin to resolve a relative path against. The ink
   wordmark rather than the white one: there is no dark band behind it any more,
   and white letters on warm paper are no letters at all. */
const LOGO = `${SITE}/brand/swenlly-wordmark-ink-email.png`;

/**
 * The wrapper every email shares: the wordmark on warm paper, a peach hairline,
 * the content, and a quiet footer.
 *
 * No dark masthead. A black band at the top of every message is what made these
 * read as notifications from a machine; on warm paper the same information
 * reads as a note from a person.
 *
 * Tables rather than flex or grid, because Outlook renders neither.
 * `preheader` is the grey line inboxes show next to the subject; without one
 * they scrape the first words of the body, which here would be a date.
 */
function shell(title: string, body: string, preheader = ""): string {
  return `<div dir="rtl" style="margin:0;padding:0;background:${WASH}">
  ${
    preheader
      ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>`
      : ""
  }
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${WASH};padding:30px 12px">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:${PAPER};border:1px solid ${LINE};border-radius:20px;overflow:hidden;font-family:${FONT}">

        <tr><td align="center" style="padding:30px 26px 0">
          <img src="${LOGO}" alt="swenlly" width="124" height="35"
               style="display:block;width:124px;height:auto;border:0;outline:none;text-decoration:none">
        </td></tr>
        <tr><td align="center" style="padding:20px 26px 0">
          <table role="presentation" cellpadding="0" cellspacing="0" width="54"><tr>
            <td style="height:3px;background:${PEACH};border-radius:999px;font-size:0;line-height:0">&nbsp;</td>
          </tr></table>
        </td></tr>

        <tr><td style="padding:22px 30px 30px">
          <h1 style="margin:0 0 18px;font-size:22px;line-height:1.35;color:${TEXT};font-weight:600;font-family:${FONT};text-align:center">${esc(title)}</h1>
          ${body}
        </td></tr>

        <tr><td align="center" style="padding:20px 26px;background:${WASH};border-top:1px solid ${LINE}">
          <p style="margin:0;font-size:12.5px;line-height:1.8;color:${MUTED};font-family:${FONT}">
            סוונלי אוטומציות · <a href="${SITE}" style="color:${MUTED}">${SITE.replace(/^https?:\/\//, "")}</a><br>
            מערכות חכמות, סוכני AI ואוטומציות לעסקים.
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</div>`;
}

/** A filled button. `<a>` styled as one — email clients do not run buttons.
 *  Peach rather than black: it is the same accent the booking page uses, and a
 *  black pill was the other half of what made these look automated. */
function button(label: string, href: string, kind: "solid" | "ghost" = "solid"): string {
  const style =
    kind === "solid"
      ? `background:${PEACH};color:${PEACH_INK};border:1px solid ${PEACH_EDGE}`
      : `background:${PAPER};color:${TEXT};border:1px solid ${LINE}`;
  return `<a href="${esc(href)}" style="display:inline-block;${style};text-decoration:none;font-size:14.5px;font-weight:600;padding:13px 24px;border-radius:999px;font-family:${FONT}">${esc(label)}</a>`;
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
 * What the client actually needs: when, how long, and where.
 *
 * Deliberately not the `details` table below. Reading somebody their own form
 * back to them in label/value rows is what makes a confirmation feel like a
 * receipt from a system — they typed it a minute ago, they know what they said.
 * One peach card with the date large in it says the same thing warmly, and the
 * rest of the message can be sentences.
 */
function whenCard(b: Booking): string {
  const w = when(b);
  const where = b.meetLink ? "Google Meet" : "נשלח קישור לפני המועד";
  return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:4px 0 2px">
    <tr><td align="center" style="background:${PEACH_SOFT};border:1px solid ${PEACH_EDGE};border-radius:18px;padding:26px 20px">
      <div style="font-family:${FONT};font-size:17px;color:${PEACH_INK};font-weight:600;line-height:1.5">${esc(w.day)}</div>
      <div style="font-family:${FONT};font-size:40px;color:${PEACH_INK};font-weight:700;line-height:1.25;letter-spacing:-.5px;direction:ltr">${esc(w.time)}</div>
      <div style="font-family:${FONT};font-size:13.5px;color:${PEACH_INK};opacity:.75;line-height:1.6">${SLOT_MINUTES} דקות · ${esc(where)}</div>
    </td></tr>
  </table>`;
}

/** A plain paragraph in the body's voice. */
function p(text: string, muted = false): string {
  return `<p style="margin:18px 0 0;font-family:${FONT};font-size:15.5px;line-height:1.9;color:${muted ? "#6B5F56" : TEXT}">${text}</p>`;
}

/** How every message to a client ends. A name at the bottom is most of what
 *  separates a note from a notification. */
function signoff(): string {
  return `<p style="margin:24px 0 0;font-family:${FONT};font-size:15.5px;line-height:1.9;color:${TEXT}">נתראה,<br><span style="font-weight:600">צוות סוונלי</span></p>`;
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
  <p style="margin:12px 0 0;font-size:12px;color:${MUTED};font-family:${FONT};text-align:center">הקישורים אישיים — עדיף לא להעביר אותם הלאה.</p>`;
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
  return send({
    from: FROM,
    to: b.email,
    reply_to: REPLY_TO,
    subject: `נקבע! נתראה ב${w.day} ב־${w.time}`,
    html: shell(
      `נקבע! נתראה ב${w.day}`,
      `${p(`היי ${esc(b.name)}, שמחנו לקבל את הפנייה — שמרנו לך מקום ביומן.`)}
       <div style="height:18px"></div>
       ${whenCard(b)}
       ${b.meetLink ? buttonRow(button("להצטרף לשיחה", b.meetLink)) : ""}
       ${p(
         b.meetLink
           ? "הקישור לשיחה כאן למעלה, והוא מחכה גם בהזמנה שצירפנו ליומן — אפשר פשוט ללחוץ כשיגיע הזמן. נשלח תזכורת שעה לפני, שלא תצטרכי לזכור."
           : "נשלח את קישור השיחה לפני המועד, ותזכורת שעה לפני — שלא תצטרכי לזכור.",
         true
       )}
       ${p("ואם משהו ישתנה — אפשר להזיז או לבטל בלחיצה, בלי להתכתב איתנו:", true)}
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
      ? `נתראה עוד שעה · ${w.time}`
      : `תזכורת · ${esc(b.business || b.name)} בעוד שעה · ${esc(b.slotLabel)}`,
    html: forClient
      ? shell(
          "נתראה עוד שעה",
          `${p(`היי ${esc(b.name)}, רק מזכירים — אנחנו נפגשים בעוד כשעה.`)}
           <div style="height:18px"></div>
           ${whenCard(b)}
           ${b.meetLink ? buttonRow(button("להצטרף לשיחה", b.meetLink)) : ""}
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
    ? `<p style="margin:12px 0 0;font-family:${FONT};font-size:13px;color:${MUTED};text-align:center">במקום ${esc(b.movedFrom)}</p>`
    : "";
  const client = send({
    from: FROM,
    to: b.email,
    reply_to: REPLY_TO,
    subject: `הזזנו — נתראה ב${when(b).day} ב־${when(b).time}`,
    html: shell(
      `הזזנו! נתראה ב${when(b).day}`,
      `${p(`היי ${esc(b.name)}, שינינו את המועד. זה החדש:`)}
       <div style="height:18px"></div>
       ${whenCard(b)}${was}
       ${b.meetLink ? buttonRow(button("להצטרף לשיחה", b.meetLink)) : ""}
       ${p(
         b.meetLink
           ? "קישור השיחה לא השתנה — אותו קישור עובד גם במועד החדש, והתזכורת תגיע שעה לפני."
           : "התזכורת תגיע שעה לפני המועד החדש.",
         true
       )}
       ${p("אם צריך לשנות שוב — בבקשה, בלי להתכתב:", true)}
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
    subject: `הפגישה בוטלה · ${b.slotLabel}`,
    html: shell(
      "ביטלנו",
      `${p(`היי ${esc(b.name)}, ביטלנו את הפגישה שהייתה ב${esc(when(b).day)} ב־${esc(when(b).time)}. לא נשלח יותר תזכורות.`)}
       ${p("אם תרצי לקבוע מועד אחר, אנחנו כאן — בלי שום לחץ:", true)}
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
