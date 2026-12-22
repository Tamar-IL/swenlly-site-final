import { createHash, timingSafeEqual } from "node:crypto";
import { after, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { addSubscriber } from "@/lib/mailerlite";
import { notifySurveySubmission, sendSurveyByEmail, sendSurveyThanks } from "@/lib/resend";
import { readIntent, readZohoMail, type InboundMail } from "@/lib/survey/email";
import { describeChoices } from "@/lib/survey/options";
import { ensureSurveyReportLoop } from "@/lib/survey/report";
import { completeChoice, recordChoice, recordVisit } from "@/lib/survey/store";

// Zoho Mail's outgoing webhook posts incoming mail here (setup: DEPLOY.md).
// Asking about the survey sends it back as an email; an answer is counted
// exactly like one from the page.

const SITE = process.env.SITE_URL || "https://swenlly.com";
/** SHA-256 of the secret in the webhook's address. Only the hash is kept here,
 *  so reading the code does not let anyone post to it. */
const KEY_HASH = "b6c45429ac35012f134de687d755c42363035095cb8a653e6d47174868b2497f";
const DAY = 24 * 60 * 60_000;

function allowed(key: string): boolean {
  return timingSafeEqual(createHash("sha256").update(key).digest(), Buffer.from(KEY_HASH, "hex"));
}

export async function POST(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!allowed(key)) return NextResponse.json({ ok: false }, { status: 404 });
  ensureSurveyReportLoop();

  // Always 200 from here on: Zoho only saves the webhook if its test call gets
  // one, and switches it off if it keeps failing. The mail itself stays in the
  // mailbox either way.
  let mail: InboundMail | null = null;
  try {
    mail = readZohoMail(await req.json());
  } catch {}
  if (mail) {
    const m = mail;
    after(() => handle(m).catch((err) => console.error("[survey-email] failed", err)));
  }
  return NextResponse.json({ ok: true });
}

async function handle(mail: InboundMail): Promise<void> {
  const intent = readIntent(mail);
  if (intent.kind === "ignore") return;
  const { email } = mail;
  // A sender's address can be faked, so nobody can be sent more than a little.
  if (!rateLimit("survey-email:all", 300, 60 * 60_000)) {
    console.error("[survey-email] hourly limit reached, message left for a person");
    return;
  }

  if (intent.kind === "request") {
    if (!rateLimit(`survey-email:ask:${email}`, 1, DAY / 2)) return;
    if (await sendSurveyByEmail(email)) await recordVisit(true, "email");
    else console.error("[survey-email] survey not sent");
    return;
  }

  // The same choice delivered twice counts once.
  if (!rateLimit(`survey-email:${intent.choice}:${email}`, 1, DAY)) return;
  if (!rateLimit(`survey-email:answers:${email}`, 3, DAY)) return;

  let refCode: string | undefined;
  try {
    const id = await recordChoice([intent.choice], intent.other, { source: "email" });
    refCode = (await completeChoice(id))?.refCode;
  } catch (err) {
    console.error("[survey-email] count not updated", err);
  }
  const choice = describeChoices([intent.choice], intent.other);
  const { name, phone, consent } = intent;
  const mailerlite = consent && (await addSubscriber({ email, name, phone, choice, refCode, source: "email" }));
  const [notified] = await Promise.all([
    notifySurveySubmission({ name, email, phone, choice, mailerlite, noConsent: !consent, refCode, cameVia: "מייל" }),
    sendSurveyThanks({ name, email, shareUrl: refCode ? `${SITE}/he/survey?ref=${refCode}` : undefined }),
  ]);
  if (!notified && !mailerlite) console.error("[survey-email] LOST — MailerLite and email both failed", { choice });
}
