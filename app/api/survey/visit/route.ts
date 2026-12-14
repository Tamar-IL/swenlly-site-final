import { NextResponse } from "next/server";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { recordVisit } from "@/lib/survey/store";
import { src as srcSchema } from "@/lib/survey/schema";
import { ensureSurveyReportLoop } from "@/lib/survey/report";

// Counts a visit to the survey page. Only a number — nothing about the visitor
// is stored. `first` is the browser's own "first time today" flag.
export async function POST(req: Request) {
  ensureSurveyReportLoop();
  if (!rateLimit(`survey-visit:${clientIp(req)}`, 20, 60_000)) return NextResponse.json({ ok: true });
  let first = false;
  let source: string | undefined;
  try {
    const body = await req.json();
    first = Boolean(body?.first);
    source = srcSchema.parse(typeof body?.src === "string" ? body.src : undefined);
    if (!source && typeof body?.ref === "string" && body.ref) source = "share";
  } catch {}
  try {
    await recordVisit(first, source);
  } catch (err) {
    console.error("[survey] visit not recorded", err);
  }
  return NextResponse.json({ ok: true });
}
