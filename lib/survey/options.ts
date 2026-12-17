// The business survey campaign — "סקר העסקים הגדול".
// One list, shared by the page, the API, the emails, the daily report and the
// chat agent, so a wording change happens in exactly one place.

export const SURVEY_SOURCE = "סקר העסקים | דצמבר 26";

/** One konz per answer: picking one moves straight on to the contact step. */
export const MAX_CHOICES = 1;

/** `text` is exactly what the visitor sees on the page, and the same words are
 *  used in the emails, the daily report and MailerLite — no other names. */
export type SurveyOption = { id: string; lead?: string; text: string };

export const SURVEY_OPTIONS: SurveyOption[] = [
  { id: "files", text: "לשתף קבצים גם לכאלו שחסומים, בלי לקבל הודעות 'חסום לי' ואז לשלוח בפרטי..." },
  { id: "quotes", text: "מערכת שתבנה לי לבד הצעות מחיר לפי מה שאבקש." },
  { id: "mailing", text: "מערכת שתוסיף לבד נרשמים לתפוצה שלי, גם כאלו שמבקשים דרך המייל." },
  { id: "secretary", text: "מזכירה דיגיטלית שתתן שירות ללקוחות שלי במקומי, במייל או בווטסאפ. אבל שתעשה את זה באנושיות:)" },
  { id: "landing", text: "אתר שימכור את המוצר שלי עם מזכירה חכמה שתעזור למשתמשים, כך לא אצטרך לטפל בפניות..." },
  { id: "appointments", text: "מערכת שתנהל את הפגישות והתורים שלי לבד, בלי שאגע בכלום. רק אקבל התראה או תזכורת לכל פגישה." },
  { id: "other", text: "אני רוצה שתפתחו לי קונץ אחר!" },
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
