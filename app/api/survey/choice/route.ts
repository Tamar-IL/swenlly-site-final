import { NextResponse } from "next/server";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { choiceSchema } from "@/lib/survey/schema";
import { recordChoice } from "@/lib/survey/store";
import { ensureSurveyReportLoop } from "@/lib/survey/report";

// Step 1: the visitor picked their konzim. Saved as counts only, so a choice
// made by someone who never leaves an email still shows in the daily report.
export async function POST(req: Request) {
  ensureSurveyReportLoop();
  if (!rateLimit(`survey-choice:${clientIp(req)}`, 10, 60_000)) {
    return NextResponse.json({ ok: false, error: "יותר מדי בקשות. נסו שוב בעוד רגע." }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "בקשה לא תקינה" }, { status: 400 });
  }
  const parsed = choiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || "בקשה לא תקינה" }, { status: 400 });
  }
  try {
    const id = await recordChoice(parsed.data.choices, parsed.data.other || undefined);
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    // Never block the visitor over a counter: step 2 still sends everything.
    console.error("[survey] choice not recorded", err);
    return NextResponse.json({ ok: true, id: null });
  }
}
