// The business survey campaign — "סקר העסקים הגדול".
// One list, shared by the page, the API, the emails, the daily report and the
// chat agent, so a wording change happens in exactly one place.

export const SURVEY_SOURCE = "סקר העסקים | דצמבר 26";

/** Any number of konzim per answer: mark as many as fit, then continue. */
export const MAX_CHOICES = 7;

/** `text` is exactly what the visitor sees on the page, and the same words are
 *  used in the emails, the daily report and MailerLite — no other names. */
export type SurveyOption = { id: string; lead?: string; text: string };

export const SURVEY_OPTIONS: SurveyOption[] = [
  { id: "files", text: "שיתוף קבצים גם למי שהאינטרנט אצלו חסום." },
  { id: "quotes", text: "מערכת שמכינה הצעת מחיר חדשה על בסיס הצעות מחיר קודמות שלך." },
  { id: "mailing", text: "צירוף נרשמים חדשים לרשימת התפוצה באופן אוטומטי, גם דרך המייל." },
  { id: "secretary", text: "מזכירה AI חכמה שמחוברת למייל/ווצאפ ועונה במקומך" },
  { id: "landing", text: "דף נחיתה עם כל הפרטים על העסק והשירות שלך" },
  { id: "appointments", text: "מערכת שקובעת ומתזכרת על תורים או פגישות עם לקוחות" },
  { id: "other", text: "אני רוצה קונץ אחר" },
];

export const OPTION_IDS = SURVEY_OPTIONS.map((o) => o.id);

export function optionTitle(id: string): string {
  const o = SURVEY_OPTIONS.find((x) => x.id === id);
  return o ? `${o.lead ? o.lead + " " : ""}${o.text}` : id;
}

/** "תזכורן תשלומים, אחר: מערכת מלאי" — for emails and MailerLite. */
export function describeChoices(choices: string[], other?: string): string {
  return choices
    .map((id) => (id === "other" ? `אחר: ${other?.trim() || "-"}` : optionTitle(id)))
    .join(", ");
}
