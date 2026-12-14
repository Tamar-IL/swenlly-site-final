// The business survey campaign — "סקר העסקים הגדול".
// One list, shared by the page, the API, the emails, the daily report and the
// chat agent, so a wording change happens in exactly one place.

export const SURVEY_SOURCE = "סקר העסקים | דצמבר 26";

/** Up to this many konzim per answer (the "other" option counts as one). */
export const MAX_CHOICES = 3;

/** `text` is shown on the page exactly as written. `label` is a short name for
 *  the owner's emails and the daily report; it is never shown to visitors. */
export type SurveyOption = { id: string; label: string; lead?: string; text: string; emoji: string };

export const SURVEY_OPTIONS: SurveyOption[] = [
  { id: "payments", emoji: "💳", label: "תזכורן תשלומים", lead: "תזכורן תשלומים:", text: "תשלום של לקוח נכשל? המערכת שולחת לו תזכורת לבד." },
  { id: "files", emoji: "📂", label: "שיתוף קבצים לאינטרנט חסום", text: "שיתוף קבצים גם למי שהאינטרנט אצלו חסום." },
  { id: "quotes", emoji: "🧾", label: "הצעות מחיר אוטומטיות", text: "מערכת שמכינה הצעת מחיר חדשה על בסיס הצעות מחיר קודמות שלך." },
  { id: "mailing", emoji: "📬", label: "רשימת תפוצה אוטומטית", text: "צירוף נרשמים חדשים לרשימת התפוצה באופן אוטומטי, גם דרך המייל." },
  { id: "secretary", emoji: "🤖", label: "מזכירה AI", text: "מזכירה AI חכמה שמחוברת למייל/ווצאפ ועונה במקומך" },
  { id: "landing", emoji: "🚀", label: "דף נחיתה לעסק", text: "דף נחיתה עם כל הפרטים על העסק והשירות שלך" },
  { id: "appointments", emoji: "📅", label: "תורים ופגישות", text: "מערכת שקובעת ומתזכרת על תורים או פגישות עם לקוחות" },
  { id: "other", emoji: "✨", label: "קונץ אחר", text: "אני רוצה קונץ אחר" },
];

export const OPTION_IDS = SURVEY_OPTIONS.map((o) => o.id);

export function optionTitle(id: string): string {
  return SURVEY_OPTIONS.find((o) => o.id === id)?.label ?? id;
}

/** "תזכורן תשלומים, אחר: מערכת מלאי" — for emails and MailerLite. */
export function describeChoices(choices: string[], other?: string): string {
  return choices
    .map((id) => (id === "other" ? `אחר: ${other?.trim() || "-"}` : optionTitle(id)))
    .join(", ");
}
