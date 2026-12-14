import { NextResponse } from "next/server";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { verifyTurnstile } from "@/lib/turnstile";
import { submitSchema } from "@/lib/survey/schema";
import { completeChoice, recordChoice } from "@/lib/survey/store";
import { describeChoices } from "@/lib/survey/options";
import { ensureSurveyReportLoop } from "@/lib/survey/report";
import { addSubscriber } from "@/lib/mailerlite";
import { notifySurveySubmission, sendSurveyThanks } from "@/lib/resend";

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
  try {
    const done = d.answerId ? await completeChoice(d.answerId) : null;
    if (!done) {
      const id = await recordChoice(d.choices, d.other || undefined);
      await completeChoice(id);
    }
  } catch (err) {
    console.error("[survey] count not updated", err);
  }

  const choice = describeChoices(d.choices, d.other || undefined);
  const name = d.name || undefined;
  const phone = d.phone || undefined;

  const subscribed = await addSubscriber({ email: d.email, name, phone, choice });
  const [notified] = await Promise.all([
    notifySurveySubmission({ name, email: d.email, phone, choice, message: d.message || undefined, mailerlite: subscribed }),
    sendSurveyThanks({ name, email: d.email }),
  ]);

  if (!subscribed && !notified) {
    console.error("[survey] LOST — MailerLite and email both failed", { choice });
    return NextResponse.json({ ok: false, error: LOST }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
