// The "share by email" message. One copy, used by the thank-you screen and by
// the confirmation email, so the wording can only ever change in one place.

export const SHARE_INVITE =
  "יש כאן קישור פרטי שלך - כל אחד שיענה לסקר דרכך - נותן לך סיכוי נוסף לקבל את הקונץ שלך במתנה לשנה שלמה.";
export const SHARE_BUTTON = "כאן משתפים במייל";

export const SHARE_SUBJECT = "חשבתי שזה יכול לעזור לך";

export function shareBody(url: string): string {
  return `שלום,
השתתפתי בסקר העסקים הגדול וחשבתי שיכול לעזור גם לך, הם מספרים על מאות בעלי עסקים כבר עובדים הרבה פחות קשה

בלי לטבוע בתפעול, בניירת ובמשימות השוטפות.
ובלי שימוש בכלים מסובכים.

והתוצאה?
לעשות רק מה שבאמת אוהבים לעשות.
כל השאר קורה לבד.

רוצה לראות איך זה נראה אצלך?

לחצי כדי לבחור מה יורד ממך כבר השבוע
${url}
ואפשר גם לקבל את זה במתנה :)`;
}

/** Opens a new message in the person's own mail app, subject and text filled
 *  in, no recipient — they choose who to send it to. Newlines as CRLF, which
 *  is what mailto bodies are specified to use. */
export function shareMailto(url: string): string {
  const enc = (t: string) => encodeURIComponent(t.replace(/\r?\n/g, "\r\n"));
  return `mailto:?subject=${enc(SHARE_SUBJECT)}&body=${enc(shareBody(url))}`;
}
