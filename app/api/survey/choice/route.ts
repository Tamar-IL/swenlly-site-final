import { NextResponse } from "next/server";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { choiceSchema } from "@/lib/survey/schema";
import { recordChoice, codeExists } from "@/lib/survey/store";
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
    const { choices, other, src, ref } = parsed.data;
    // A share code only counts if someone really holds it.
    const referredBy = ref && (await codeExists(ref)) ? ref : undefined;
    const id = await recordChoice(choices, other || undefined, {
      source: src || (referredBy ? "share" : undefined),
      referredBy,
    });
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    // Never block the visitor over a counter: step 2 still sends everything.
    console.error("[survey] choice not recorded", err);
    return NextResponse.json({ ok: true, id: null });
  }
}
