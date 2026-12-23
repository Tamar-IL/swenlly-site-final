import { NextResponse } from "next/server";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { verifyTurnstile } from "@/lib/turnstile";
import { submitSchema } from "@/lib/survey/schema";
import { completeChoice, recordChoice, codeExists, type Answer } from "@/lib/survey/store";
import { describeChoices } from "@/lib/survey/options";
import { ensureSurveyReportLoop } from "@/lib/survey/report";
import { addLead } from "@/lib/leads-store";
import { addSubscriber } from "@/lib/mailerlite";
import { notifySurveySubmission, sendSurveyThanks } from "@/lib/resend";

const SITE = process.env.SITE_URL || "https://swenlly.com";
const LOST = "לא הצלחנו לקלוט את התשובה. אפשר לנסות שוב בעוד רגע, או לכתוב לנו ל־info@swenlly.com.";

// Step 2: contact details. Goes to MailerLite (the survey's group), to the
// owner's inbox as "new submission", and a confirmation goes to the visitor.
export async function POST(req: Request) {
  ensureSurveyReportLoop();
  const ip = clientIp(req);
  if (!rateLimit(`survey-submit:${ip}`, 6, 60_000)) {
    return NextResponse.json({ ok: false, error: "יותר מדי בקשות. נסו שוב בעוד רגע." }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "בקשה לא תקינה" }, { status: 400 });
  }
  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "בקשה לא תקינה" }, { status: 400 });
  }
  const d = parsed.data;
  if (d.hp) return NextResponse.json({ ok: true }); // honeypot

  if (!(await verifyTurnstile(d.turnstileToken, ip))) {
    return NextResponse.json({ ok: false, error: "אימות האבטחה נכשל. אפשר לרענן את הדף ולנסות שוב." }, { status: 400 });
  }

  // Mark the step-1 answer finished, so the report does not list it as
  // abandoned. If step 1 never reached us, record the answer now instead.
  const referredBy = d.ref && (await codeExists(d.ref)) ? d.ref : undefined;
  const origin = { source: d.src || (referredBy ? "share" : undefined), referredBy };
  let done: Answer | null = null;
  try {
    done = d.answerId ? await completeChoice(d.answerId, origin) : null;
    if (!done) done = await completeChoice(await recordChoice(d.choices, d.other || undefined, origin), origin);
  } catch (err) {
    console.error("[survey] count not updated", err);
  }
  // The participant's own share link: every friend who answers through it is
  // another entry in the draw. Without a code (the store failed) there is no
  // link to give, and the thank-you simply leaves it out.
  const code = done?.refCode;
  const shareUrl = code ? `${SITE}/he/survey?ref=${code}` : undefined;
  const cameVia = done?.referredBy ? `שיתוף של ${done.referredBy}` : done?.source || origin.source || "ישיר";

  const choice = describeChoices(d.choices, d.other || undefined);
  const name = d.name || undefined;
  const phone = d.phone || undefined;

  await addLead({ kind: "survey", name, phone, email: d.email, detail: choice, message: d.message || undefined, source: done?.source || origin.source, consent: true });
  const subscribed = await addSubscriber({
    email: d.email,
    name,
    phone,
    choice,
    refCode: code,
    referredBy: done?.referredBy,
    source: done?.source || origin.source,
  });
  const [notified] = await Promise.all([
    notifySurveySubmission({
      name,
      email: d.email,
      phone,
      choice,
      message: d.message || undefined,
      mailerlite: subscribed,
      refCode: code,
      cameVia,
    }),
    sendSurveyThanks({ name, email: d.email, shareUrl }),
  ]);

  if (!subscribed && !notified) {
    console.error("[survey] LOST — MailerLite and email both failed", { choice });
    return NextResponse.json({ ok: false, error: LOST }, { status: 502 });
  }
  return NextResponse.json({ ok: true, shareUrl });
}
