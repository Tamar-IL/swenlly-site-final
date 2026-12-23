import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { createRecord } from "@/lib/airtable";
import { addLead } from "@/lib/leads-store";
import { addSubscriber, NEWS_GROUP_ID, SURVEY_GROUP_ID } from "@/lib/mailerlite";
import { notifySurveySubmission, sendSurveyByEmail, sendSurveyThanks } from "@/lib/resend";
import { readIntent, readZohoMail, wantsNews, type InboundMail } from "@/lib/survey/email";
import { noteMail, type MailResult } from "@/lib/survey/email-status";
import { describeChoices } from "@/lib/survey/options";
import { ensureSurveyReportLoop } from "@/lib/survey/report";
import { completeChoice, recordChoice, recordVisit } from "@/lib/survey/store";

// A Zoho Mail filter function posts incoming mail here (setup: DEPLOY.md).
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

  // Always 200 from here on, so Zoho does not give up on us; `result` says what
  // was done. The mail itself stays in the mailbox either way.
  const raw = await req.text().catch(() => "");
  let result: MailResult;
  try {
    let body: unknown = null;
    try {
      body = JSON.parse(raw);
    } catch {}
    const mail = readZohoMail(body);
    if (!mail) {
      // The shape only, never the content: this is somebody's mail.
      console.error("[survey-email] unreadable", { length: raw.length, json: body !== null, fields: body && typeof body === "object" ? Object.keys(body).slice(0, 20) : [] });
    }
    result = mail ? await handle(mail) : "unreadable";
  } catch (err) {
    console.error("[survey-email] failed", err);
    result = "failed";
  }
  noteMail(result);
  return NextResponse.json({ ok: true, result });
}

/** Who was sent the survey, and when. Forgotten if sending failed, so writing
 *  again works. */
const sentTo = new Map<string, number>();

async function handle(mail: InboundMail): Promise<MailResult> {
  const intent = readIntent(mail);
  const news = wantsNews(mail);
  if (intent.kind === "ignore" && !news) return "skipped: not about the survey";
  const { email } = mail;
  // A sender's address can be faked, so nobody can be sent more than a little.
  if (!rateLimit("survey-email:all", 300, 60 * 60_000)) {
    console.error("[survey-email] hourly limit reached, message left for a person");
    return "skipped: hourly limit";
  }

  if (news && rateLimit(`survey-email:news:${email}`, 1, DAY)) await joinNews(email, intent);
  if (intent.kind === "ignore") return "joined newsletter";

  if (intent.kind === "request") {
    if (Date.now() - (sentTo.get(email) ?? 0) < DAY / 2) return "already sent to this person today";
    sentTo.set(email, Date.now());
    if (!(await sendSurveyByEmail(email))) {
      sentTo.delete(email);
      return "survey NOT sent: email failed";
    }
    await recordVisit(true, "email").catch((err) => console.error("[survey-email] visit not counted", err));
    return "survey sent";
  }

  // The same choice delivered twice counts once.
  if (!rateLimit(`survey-email:${intent.choice}:${email}`, 1, DAY)) return "answer already counted";
  if (!rateLimit(`survey-email:answers:${email}`, 3, DAY)) return "answer already counted";

  let refCode: string | undefined;
  try {
    const id = await recordChoice([intent.choice], intent.other, { source: "email" });
    refCode = (await completeChoice(id))?.refCode;
  } catch (err) {
    console.error("[survey-email] count not updated", err);
  }
  const choice = describeChoices([intent.choice], intent.other);
  const { name, phone, consent } = intent;
  await addLead({ kind: "survey", name, phone, email, detail: choice, source: "email", consent });
  const mailerlite = consent && (await addSubscriber({ email, name, phone, choice, refCode, source: "email", groups: NEWS_GROUP_ID ? [SURVEY_GROUP_ID, NEWS_GROUP_ID] : undefined }));
  const [notified] = await Promise.all([
    notifySurveySubmission({ name, email, phone, choice, mailerlite, noConsent: !consent, refCode, cameVia: "מייל" }),
    sendSurveyThanks({ name, email, shareUrl: refCode ? `${SITE}/he/survey?ref=${refCode}` : undefined }),
  ]);
  if (!notified && !mailerlite) console.error("[survey-email] LOST — MailerLite and email both failed", { choice });
  return "answer counted";
}

/** The newsletter: the same Airtable record the site's own form makes, and
 *  MailerLite. A survey answer reaches MailerLite with its choice, below. */
async function joinNews(email: string, intent: ReturnType<typeof readIntent>): Promise<void> {
  const person = intent.kind === "answer" ? intent : { name: undefined, phone: undefined };
  if (intent.kind !== "answer") await addLead({ kind: "newsletter", email, source: "email", consent: true });
  const [saved, listed] = await Promise.all([
    createRecord("Leads", {
      name: person.name || "ניוזלטר",
      phone: person.phone || "-",
      email,
      message: "",
      source: "newsletter",
      locale: "he",
      status: "New",
      createdAt: new Date().toISOString(),
    }),
    intent.kind === "answer" || addSubscriber({ email, source: "email", groups: NEWS_GROUP_ID ? [NEWS_GROUP_ID] : [] }),
  ]);
  if (!saved.ok && !listed) console.error("[survey-email] newsletter signup LOST");
}
