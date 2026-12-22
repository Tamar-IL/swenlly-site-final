// The survey's daily report, emailed at 21:00 Israel time.
//
// Not on Friday night or the eve of a chag: the check is whether TOMORROW is
// Shabbat or a yom tov, because at 21:00 the evening already belongs to it.
// A skipped evening is not lost — each report covers everything since the last
// one that went out, so Motzaei Shabbat's report includes Friday too.
//
// Same shape as the booking reminders: a sweep inside the Node process, started
// by /api/health (which Docker's healthcheck calls every few seconds) and by the
// survey routes, so it survives restarts without an external scheduler.

import { snapshot, markReported, visitTotals, type Answer } from "./store";
import { SURVEY_OPTIONS, optionTitle } from "./options";
import { sendSurveyReport, surveyEmailBits } from "../resend";
import { addDays, dayKey, wallOf, formatSlot } from "../time";
import { dayBlock } from "../hebcal";

const REPORT_HOUR = 21;
const SWEEP_MS = 10 * 60 * 1000;
/** A choice without details this long is counted as abandoned. Younger ones
 *  may still be filling in the form, so they wait for the next report. */
const ABANDON_MS = 30 * 60 * 1000;

const { esc, NAVY, MUTED, LINE, FONT } = surveyEmailBits;

async function tonightIsHoly(now: Date): Promise<boolean> {
  const tomorrow = addDays(now, 1);
  try {
    const b = await dayBlock(tomorrow, now, 3);
    return b?.reason === "shabbat" || b?.reason === "yomtov";
  } catch {
    return wallOf(tomorrow).weekday === 6;
  }
}

function dueNow(now: Date, lastReportAt?: string): boolean {
  if (wallOf(now).hour < REPORT_HOUR) return false;
  if (!lastReportAt) return true;
  const last = new Date(lastReportAt);
  // Already sent this evening.
  return !(dayKey(last) === dayKey(now) && wallOf(last).hour >= REPORT_HOUR);
}

function tally(answers: Answer[]): Map<string, number> {
  const m = new Map<string, number>(SURVEY_OPTIONS.map((o) => [o.id, 0]));
  for (const a of answers) for (const c of a.choices) m.set(c, (m.get(c) || 0) + 1);
  return m;
}

function cell(v: string | number, opts: { bold?: boolean; align?: string } = {}): string {
  return `<td style="padding:7px 8px;border-bottom:1px solid ${LINE};font-size:13.5px;font-family:${FONT};text-align:${opts.align || "right"};${opts.bold ? `font-weight:bold;color:${NAVY}` : ""}">${esc(String(v))}</td>`;
}

function stat(label: string, value: number): string {
  return `<td align="center" style="padding:10px 6px;font-family:${FONT}">
    <div style="font-size:26px;font-weight:bold;color:${NAVY};line-height:1.1">${value}</div>
    <div style="font-size:12px;color:${MUTED}">${esc(label)}</div>
  </td>`;
}

function h(title: string): string {
  return `<h3 style="margin:22px 0 8px;font-size:16px;color:${NAVY};font-family:${FONT}">${esc(title)}</h3>`;
}

export async function buildReport(now = new Date()): Promise<{ subject: string; html: string; ids: string[]; totals: { visits: number; unique: number } }> {
  const d = await snapshot();
  const totals = visitTotals(d);
  const newVisits = totals.visits - (d.reportedVisits || 0);
  const newUnique = totals.unique - (d.reportedUnique || 0);

  const ripe = (a: Answer) => a.completedAt || now.getTime() - Date.parse(a.at) >= ABANDON_MS;
  const fresh = d.answers.filter((a) => !a.reportedAt && ripe(a));
  const done = fresh.filter((a) => a.completedAt);
  const dropped = fresh.filter((a) => !a.completedAt);

  const allDone = d.answers.filter((a) => a.completedAt);
  const allDropped = d.answers.filter((a) => !a.completedAt && ripe(a));
  const tDone = tally(allDone);
  const tDropped = tally(allDropped);
  const ranking = SURVEY_OPTIONS.map((o) => ({
    title: optionTitle(o.id),
    done: tDone.get(o.id) || 0,
    dropped: tDropped.get(o.id) || 0,
  })).sort((a, b) => b.done - a.done || b.dropped - a.dropped);

  const since = d.lastReportAt ? `מאז הדוח הקודם (${formatSlot(new Date(d.lastReportAt))})` : "מתחילת הקמפיין";

  let html = `<p style="margin:0 0 6px;color:${MUTED};font-size:13px">${esc(since)}</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid ${LINE};border-radius:10px"><tr>
    ${stat("כניסות", newVisits)}
    ${stat("מבקרים שונים", newUnique)}
    ${stat("השאירו פרטים", done.length)}
    ${stat("בחרו ולא השאירו", dropped.length)}
  </tr></table>`;

  html += h("דירוג הקונצים — מתחילת הקמפיין");
  html += `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">
    <tr>${cell("#", { bold: true })}${cell("קונץ", { bold: true })}${cell("השאירו פרטים", { bold: true, align: "center" })}${cell("לא השאירו", { bold: true, align: "center" })}</tr>
    ${ranking.map((r, i) => `<tr>${cell(i + 1)}${cell(r.title)}${cell(r.done, { align: "center", bold: i === 0 && r.done > 0 })}${cell(r.dropped, { align: "center" })}</tr>`).join("")}
  </table>`;

  // Where people came from, for the whole campaign.
  const sourceNames = new Set<string>([
    ...Object.keys(d.sources || {}),
    ...d.answers.map((a) => a.source || "direct"),
  ]);
  const bySource = [...sourceNames]
    .map((src) => ({
      src,
      visits: (d.sources || {})[src] || 0,
      done: allDone.filter((a) => (a.source || "direct") === src).length,
      dropped: allDropped.filter((a) => (a.source || "direct") === src).length,
    }))
    .sort((a, b) => b.done - a.done || b.visits - a.visits);
  const srcName = (s: string) => (s === "direct" ? "ישיר (בלי מקור)" : s === "share" ? "שיתוף של משתתף" : s === "email" ? "מייל (סקר שנשלח במייל)" : s);
  html += h("מאיפה הגיעו — מתחילת הקמפיין");
  html += `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">
    <tr>${cell("מקור", { bold: true })}${cell("כניסות", { bold: true, align: "center" })}${cell("השאירו פרטים", { bold: true, align: "center" })}${cell("לא השאירו", { bold: true, align: "center" })}</tr>
    ${bySource.map((r) => `<tr>${cell(srcName(r.src))}${cell(r.visits, { align: "center" })}${cell(r.done, { align: "center" })}${cell(r.dropped, { align: "center" })}</tr>`).join("")}
  </table>`;

  // Extra entries in the draw: one per friend who finished through a share link.
  const refs = new Map<string, number>();
  for (const a of allDone) if (a.referredBy) refs.set(a.referredBy, (refs.get(a.referredBy) || 0) + 1);
  html += h("שיתופים — כרטיסים נוספים בהגרלה");
  html += refs.size
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">
        <tr>${cell("קוד שיתוף", { bold: true })}${cell("חברים שענו דרכו", { bold: true, align: "center" })}${cell("סה\"כ כרטיסים בהגרלה", { bold: true, align: "center" })}</tr>
        ${[...refs.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([code, n]) => `<tr>${cell(code)}${cell(n, { align: "center" })}${cell(n + 1, { align: "center", bold: true })}</tr>`)
          .join("")}
      </table>
      <p style="margin:8px 0 0;font-size:12px;color:${MUTED}">כדי לדעת של מי הקוד: לחפש אותו בתיבת המייל, במיילים "new submission" (שורת "קוד השיתוף שלו/ה"), או בשדה Survey ref code ב־MailerLite.</p>`
    : `<p style="margin:0;color:${MUTED};font-size:14px">עדיין אין.</p>`;

  const others = [...done, ...dropped].filter((a) => a.other);
  if (others.length) {
    html += h("קונצים אחרים שביקשו");
    html += others
      .map((a) => `<p style="margin:0 0 6px;font-size:14px">• ${esc(a.other!)}${a.completedAt ? "" : ` <span style="color:${MUTED}">(לא השאירו פרטים)</span>`}</p>`)
      .join("");
  }

  html += h("בחירות שלא הושלמו (בחרו ולא השאירו פרטים)");
  html += dropped.length
    ? dropped
        .map((a) => `<p style="margin:0 0 6px;font-size:14px">• ${esc(formatSlot(new Date(a.at)))} — ${esc(a.choices.map((c) => (c === "other" ? `אחר: ${a.other || "-"}` : optionTitle(c))).join(", "))}</p>`)
        .join("")
    : `<p style="margin:0;color:${MUTED};font-size:14px">אין.</p>`;

  html += `<p style="margin:22px 0 0;font-size:12px;color:${MUTED}">סה"כ בקמפיין: ${totals.visits} כניסות · ${totals.unique} מבקרים שונים · ${allDone.length} השאירו פרטים · ${allDropped.length} לא השלימו. פרטי המשתתפים נמצאים במיילים "new submission" וב־MailerLite.</p>`;

  const subject = `דוח סקר העסקים · ${newVisits} כניסות · ${done.length} השאירו פרטים`;
  return { subject, html, ids: fresh.map((a) => a.id), totals };
}

let running = false;

export async function sweepSurveyReport(now = new Date()): Promise<"sent" | "not-due" | "holy" | "failed"> {
  if (running) return "not-due";
  running = true;
  try {
    const d = await snapshot();
    if (!dueNow(now, d.lastReportAt)) return "not-due";
    if (await tonightIsHoly(now)) return "holy";
    const r = await buildReport(now);
    const ok = await sendSurveyReport(r.subject, r.html);
    if (!ok) return "failed"; // retried on the next sweep
    await markReported(now, r.ids, r.totals);
    return "sent";
  } catch (err) {
    console.error("[survey] report failed", err);
    return "failed";
  } finally {
    running = false;
  }
}

const KEY = Symbol.for("swenlly.surveyReportLoop");
type Holder = { [KEY]?: NodeJS.Timeout };

export function ensureSurveyReportLoop(): void {
  const holder = globalThis as unknown as Holder;
  if (holder[KEY]) return;
  const timer = setInterval(() => {
    sweepSurveyReport().catch((err) => console.error("[survey] sweep error", err));
  }, SWEEP_MS);
  timer.unref?.();
  holder[KEY] = timer;
}
