// What happened to the last mail that reached the survey webhook, for
// /api/health. Without it "I wrote and got nothing back" cannot be placed: did
// Zoho never call, or did the site skip the mail? Counts and an outcome only,
// never who wrote or what. On globalThis because the two routes may be bundled
// apart. Starts over with the container.

export type MailResult =
  | "survey sent"
  | "survey NOT sent: email failed"
  | "already sent to this person today"
  | "answer counted"
  | "answer already counted"
  | "joined newsletter"
  | "skipped: not about the survey"
  | "skipped: hourly limit"
  | "unreadable"
  | "failed";

type Status = { received: number; lastAt: string | null; lastResult: MailResult | null };

const g = globalThis as typeof globalThis & { __surveyMail?: Status };
const status: Status = (g.__surveyMail ||= { received: 0, lastAt: null, lastResult: null });

export function noteMail(result: MailResult): void {
  status.received++;
  status.lastAt = new Date().toISOString();
  status.lastResult = result;
  console.log(`[survey-email] ${result}`);
}

export function surveyMailStatus(): Status {
  return { ...status };
}
