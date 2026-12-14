import { z } from "zod";

// Israeli phone: 0xx-xxxxxxx or +972..., allow spaces/dashes; also allow "-" placeholder for newsletter.
const phone = z
  .string({ error: (iss) => (iss.input === undefined ? "נא למלא מספר טלפון" : undefined) })
  .trim()
  .min(1, "נא למלא מספר טלפון")
  .max(30, "מספר הטלפון ארוך מדי")
  .regex(/^[-+0-9()\s]{1,30}$/, "מספר טלפון לא תקין");

export const leadSchema = z.object({
  name: z.string().trim().min(1, "נא למלא שם").max(120, "השם ארוך מדי"),
  phone,
  email: z.string().trim().email("אימייל לא תקין").max(160, "האימייל ארוך מדי").optional().or(z.literal("")),
  message: z.string().trim().max(2000, "ההודעה ארוכה מדי — עד 2000 תווים").optional().or(z.literal("")),
  source: z.string().max(60).default("contact"),
  locale: z.string().max(10).default("he"),
  // The visitor ticked the box. A form that only checks this in the browser is
  // checking nothing, so the record is refused here too.
  consent: z.literal(true, {
    error: "כדי להמשיך, צריך לסמן את תיבת האישור.",
  }),
  turnstileToken: z.string().optional(),
  hp: z.string().optional(), // honeypot
});
export type LeadInput = z.infer<typeof leadSchema>;

export const bookingSchema = z.object({
  name: z.string({ error: (iss) => (iss.input === undefined ? "נא למלא שם" : undefined) }).trim().min(1, "נא למלא שם").max(120, "השם ארוך מדי"),
  phone,
  email: z
    .string({ error: (iss) => (iss.input === undefined ? "נא למלא אימייל" : undefined) })
    .trim()
    .email("אימייל לא תקין")
    .max(160, "האימייל ארוך מדי"),
  // A slot is a UTC instant, not a wall-clock string: the server re-derives the
  // Israel time from it so a visitor in another timezone cannot shift a meeting.
  slot: z.string({ error: (iss) => (iss.input === undefined ? "נא לבחור מועד מהיומן" : undefined) }).trim().datetime({ message: "נא לבחור מועד מהיומן" }),
  business: z
    .string({ error: (iss) => (iss.input === undefined ? "נא למלא את שם העסק" : undefined) })
    .trim()
    .min(1, "נא למלא את שם העסק")
    .max(160, "שם העסק ארוך מדי"),
  field: z.string().trim().max(120, "התחום ארוך מדי").optional().or(z.literal("")),
  // The form asks for one of a fixed list and will not submit without it. Here
  // it stays optional and free-form on purpose: the agent books through this
  // same schema from a conversation, where the subject comes out in sentences
  // rather than as a chip, and a booking is worth more than a tidy field.
  category: z.string().trim().max(60, "הנושא ארוך מדי").optional().or(z.literal("")),
  topic: z
    .string({ error: (iss) => (iss.input === undefined ? "נא לכתוב על מה נדבר" : undefined) })
    .trim()
    .min(1, "נא לכתוב על מה נדבר")
    .max(400, "הנושא ארוך מדי"),
  locale: z.string().max(10).default("he"),
  consent: z.literal(true, {
    error: "כדי להמשיך, צריך לסמן את תיבת האישור.",
  }),
  turnstileToken: z.string().optional(),
  hp: z.string().optional(),
});
export type BookingInput = z.infer<typeof bookingSchema>;

export const agentSchema = z.object({
  sessionId: z.string().trim().min(1).max(80),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      })
    )
    .min(1)
    .max(40),
  locale: z.string().max(10).default("he"),
  /** Which page the chat is open on. "survey" adds the campaign's details. */
  page: z.enum(["site", "survey"]).default("site"),
  turnstileToken: z.string().optional(),
});
export type AgentInput = z.infer<typeof agentSchema>;
