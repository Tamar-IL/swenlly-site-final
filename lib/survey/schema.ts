import { z } from "zod";
import { MAX_CHOICES, OPTION_IDS } from "./options";

const choices = z
  .array(z.string().refine((id) => OPTION_IDS.includes(id), "בחירה לא מוכרת"))
  .min(1, "נא לבחור קונץ")
  .max(MAX_CHOICES, "אפשר לבחור קונץ אחד")
  .transform((a) => [...new Set(a)]);

const other = z.string().trim().max(500, "התיאור ארוך מדי — עד 500 תווים").optional().or(z.literal(""));

/** "Other" without a description tells nobody anything. */
function otherFilled(d: { choices: string[]; other?: string }): boolean {
  return !d.choices.includes("other") || Boolean(d.other && d.other.trim());
}
const OTHER_MSG = { message: "ספרו לנו בכמה מילים איזה קונץ הייתם רוצים", path: ["other"] };

/** Where the visitor came from. Anything malformed is dropped, never an error:
 *  a mistyped campaign link must not stop someone from answering. */
export const src = z
  .string()
  .optional()
  .transform((v) => (v && /^[a-z0-9_-]{1,32}$/i.test(v) ? v.toLowerCase() : undefined));
export const ref = z
  .string()
  .optional()
  .transform((v) => (v && /^[a-z2-9]{6}$/.test(v) ? v : undefined));

export const choiceSchema = z.object({ choices, other, src, ref }).refine(otherFilled, OTHER_MSG);

export const submitSchema = z
  .object({
    answerId: z.string().max(40).optional(),
    src,
    ref,
    choices,
    other,
    email: z
      .string({ error: (iss) => (iss.input === undefined ? "נא למלא אימייל" : undefined) })
      .trim()
      .min(1, "נא למלא אימייל")
      .email("כתובת האימייל לא נראית תקינה")
      .max(160, "האימייל ארוך מדי"),
    name: z.string().trim().max(120, "השם ארוך מדי").optional().or(z.literal("")),
    phone: z
      .string()
      .trim()
      .max(30, "מספר הטלפון ארוך מדי")
      .regex(/^[-+0-9()\s]*$/, "מספר הטלפון לא נראה תקין")
      .optional()
      .or(z.literal("")),
    message: z.string().trim().max(2000, "ההודעה ארוכה מדי — עד 2000 תווים").optional().or(z.literal("")),
    consent: z.literal(true, { error: "כדי להשתתף צריך לסמן את תיבת האישור." }),
    turnstileToken: z.string().optional(),
    hp: z.string().optional(),
  })
  .refine(otherFilled, OTHER_MSG);
