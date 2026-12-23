import { NextResponse } from "next/server";
import { ensureReminderLoop } from "@/lib/reminders";
import { hebcalStatus } from "@/lib/hebcal";
import { busyStatus } from "@/lib/google-calendar";
import { ensureTranscriptLoop, transcriptStatus } from "@/lib/agent-transcripts";
import { surveyMailStatus } from "@/lib/survey/email-status";
import { ensureSurveyReportLoop } from "@/lib/survey/report";
import { mailerliteConfigured } from "@/lib/mailerlite";

export const dynamic = "force-dynamic";

/**
 * Which integrations the running container actually sees.
 *
 * Reports presence, never values — no key, address or id is returned, so this
 * is safe to curl from anywhere. It exists because every adapter here fails
 * soft: a misspelled variable name (NOTIFY-EMAIL instead of NOTIFY_EMAIL) looks
 * identical to a working setup until a lead goes missing.
 */
export function GET() {
  // Docker's HEALTHCHECK hits this every 30s, which makes it the one place
  // guaranteed to run soon after a restart. Starting the reminder sweep here
  // means meetings booked before the restart still get their hour-before email,
  // even if nobody visits the site in between. It is idempotent.
  ensureReminderLoop();
  // Same reasoning for the transcript sweep: a conversation that ended just
  // before a quiet spell still gets emailed.
  ensureTranscriptLoop();
  // And the survey's 21:00 daily report.
  ensureSurveyReportLoop();

  const provider = (process.env.LLM_PROVIDER || "anthropic").toLowerCase().trim();
  const usingOpenAI = ["openai", "gpt", "chatgpt"].includes(provider);

  const airtable =
    !!process.env.AIRTABLE_API_KEY && !!process.env.AIRTABLE_BASE_ID;
  const resend = !!process.env.RESEND_API_KEY;
  // NEXT_PUBLIC_* is inlined at BUILD time, so this is the key the browser is
  // actually using — not whatever .env says now. That gap is the whole problem:
  // a stale or mistyped key looks identical to a working setup from the server
  // side, and shows up only as a widget that refuses to verify. The sitekey is
  // public (it ships in every page's HTML), so printing it here reveals nothing
  // and makes "does this match the Cloudflare dashboard?" a one-line check.
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY || "";

  const google =
    !!process.env.GOOGLE_CLIENT_ID &&
    !!process.env.GOOGLE_CLIENT_SECRET &&
    !!process.env.GOOGLE_REFRESH_TOKEN;

  // The question this endpoint exists to answer: if someone submits the contact
  // form right now, does it reach anyone?
  const destinations = [airtable && "airtable", resend && "email"].filter(Boolean);

  return NextResponse.json({
    ok: true,
    // What this container was built from. "I merged it but I cannot see it" has
    // two very different causes — a deploy that did not land, and a browser
    // holding a cached page — and from outside they look identical. If `commit`
    // matches the newest commit on main, the site is current and the answer is
    // a hard refresh.
    build: {
      commit: process.env.BUILD_SHA || "unknown — built without a commit stamp",
      builtAt: process.env.BUILD_TIME || null,
    },
    leadsReach: destinations.length ? destinations : "NOBODY — submissions will be rejected",

    comingSoon: process.env.COMING_SOON === "true",
    integrations: {
      airtable,
      resend,
      // false means NOTIFY_EMAIL was not read and the built-in default is in use —
      // the usual cause is a hyphen or a space in the variable name.
      notifyEmailFromEnv: !!process.env.NOTIFY_EMAIL,
      turnstile: !!process.env.TURNSTILE_SECRET,
      // Compare against Cloudflare → Turnstile → your widget → Site key.
      // If they differ, the forms will fail however the widget is configured.
      turnstileSitekeyInBuild: sitekey || "NOT BAKED IN — rebuild with it set",
      // false means bookings are confirmed without a Google Meet link.
      googleMeet: google,
      // false means survey answers are NOT reaching the MailerLite group.
      mailerlite: mailerliteConfigured(),
    },
    // Mail from Zoho since the last restart. received:0 after someone wrote in
    // means Zoho never called us; otherwise lastResult says what we did with it.
    surveyMail: surveyMailStatus(),
    // degraded:true means the container could not reach hebcal.com, so only
    // Shabbat is being blocked and every chag is bookable. Nothing else shows
    // this — the site looks perfectly healthy while it happens.
    holidays: hebcalStatus(),
    // Hours blocked in Google Calendar. ok:false means the calendar is not being
    // read and blocked hours are NOT being hidden — the error says why.
    calendarBlocking: busyStatus(),
    agent: {
      provider: usingOpenAI ? "openai" : "anthropic",
      keyPresent: usingOpenAI
        ? !!process.env.OPENAI_API_KEY
        : !!process.env.ANTHROPIC_API_KEY,
      // Conversations held in memory, waiting to go quiet before they are
      // emailed. A number that only ever grows means the sweep is not running.
      transcripts: transcriptStatus(),
    },
  });
}
