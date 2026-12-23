// MailerLite adapter: adds a subscriber to a group. Upsert, so someone already
// on the list keeps their other groups and simply joins this one too.
// No-ops (logs) when MAILERLITE_API_KEY is missing, like the other adapters.

const API = "https://connect.mailerlite.com/api";

/** The survey's group in MailerLite: "סקר העסקים | דצמבר 26". */
export const SURVEY_GROUP_ID = process.env.MAILERLITE_SURVEY_GROUP_ID || "206786294663087506";

/** The newsletter's group. Not set: newsletter signups join the account's
 *  general subscriber list, without a group. */
export const NEWS_GROUP_ID = process.env.MAILERLITE_NEWS_GROUP_ID?.trim() || null;

/** Custom fields the survey fills, created on first use if missing:
 *  - what the person chose, so a later campaign can go to everyone who asked
 *    for a given konz;
 *  - their own share code, who referred them, and where they came from, so
 *    the draw's extra entries can be checked from MailerLite too. */
const FIELDS = [
  { key: "survey_konz", name: "Survey konz" },
  { key: "survey_ref_code", name: "Survey ref code" },
  { key: "survey_referred_by", name: "Survey referred by" },
  { key: "survey_source", name: "Survey source" },
] as const;
type FieldKey = (typeof FIELDS)[number]["key"];

function key(): string | null {
  return process.env.MAILERLITE_API_KEY?.trim() || null;
}

async function call(pathname: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${API}${pathname}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key()}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init.headers || {}),
    },
  });
}

let fieldsReady: Promise<Set<FieldKey>> | null = null;

/** Which of our fields exist in the account (creating the missing ones). */
async function ensureFields(): Promise<Set<FieldKey>> {
  const ready = new Set<FieldKey>();
  try {
    const res = await call(`/fields?limit=100&filter[keyword]=${encodeURIComponent("survey")}`);
    if (res.ok) {
      const body = (await res.json()) as { data?: { key?: string }[] };
      for (const f of body.data || []) if (FIELDS.some((x) => x.key === f.key)) ready.add(f.key as FieldKey);
    }
    for (const f of FIELDS) {
      if (ready.has(f.key)) continue;
      const made = await call("/fields", { method: "POST", body: JSON.stringify({ name: f.name, type: "text" }) });
      if (made.ok) ready.add(f.key);
      else console.error("[mailerlite] could not create field", f.key, made.status, await made.text());
    }
  } catch (err) {
    console.error("[mailerlite] field check failed", err);
  }
  return ready;
}

export function mailerliteConfigured(): boolean {
  return Boolean(key());
}

export async function addSubscriber(s: {
  email: string;
  name?: string;
  phone?: string;
  choice?: string;
  refCode?: string;
  referredBy?: string;
  source?: string;
  /** Defaults to the survey's group. */
  groups?: string[];
}): Promise<boolean> {
  if (!key()) {
    console.warn("[mailerlite] MAILERLITE_API_KEY not set — subscriber skipped");
    return false;
  }
  // Retried on the next signup if a field could not be made.
  fieldsReady ||= ensureFields().then((ok) => {
    if (ok.size < FIELDS.length) fieldsReady = null;
    return ok;
  });
  const ready = await fieldsReady;

  const fields: Record<string, string> = {};
  if (s.name) fields.name = s.name;
  if (s.phone) fields.phone = s.phone;
  const custom: Partial<Record<FieldKey, string | undefined>> = {
    survey_konz: s.choice?.slice(0, 1000),
    survey_ref_code: s.refCode,
    survey_referred_by: s.referredBy,
    survey_source: s.source,
  };
  for (const [k, v] of Object.entries(custom)) if (v && ready.has(k as FieldKey)) fields[k] = v;

  try {
    const res = await call("/subscribers", {
      method: "POST",
      body: JSON.stringify({
        email: s.email,
        fields,
        groups: s.groups || [SURVEY_GROUP_ID],
      }),
    });
    if (!res.ok) {
      console.error("[mailerlite] subscribe failed", res.status, await res.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error("[mailerlite] subscribe error", err);
    return false;
  }
}

/** Everyone in the survey's group, for the leads list. */
export async function surveySubscribers(): Promise<
  { email: string; name?: string; phone?: string; detail?: string; source?: string; createdAt?: string }[]
> {
  if (!key()) return [];
  const out = [];
  let cursor = "";
  for (let page = 0; page < 20; page++) {
    const res = await call(`/groups/${SURVEY_GROUP_ID}/subscribers?limit=500${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
    if (!res.ok) throw new Error(`MailerLite ${res.status}`);
    const body = (await res.json()) as {
      data?: { email?: string; subscribed_at?: string; fields?: Record<string, string | null> }[];
      meta?: { next_cursor?: string | null };
    };
    for (const s of body.data || []) {
      if (!s.email) continue;
      const f = s.fields || {};
      const when = s.subscribed_at ? new Date(`${s.subscribed_at.replace(" ", "T")}Z`) : null;
      out.push({
        email: s.email,
        name: f.name || undefined,
        phone: f.phone || undefined,
        detail: f.survey_konz || undefined,
        source: f.survey_source || undefined,
        createdAt: when && !Number.isNaN(when.getTime()) ? when.toISOString() : undefined,
      });
    }
    cursor = body.meta?.next_cursor || "";
    if (!cursor) break;
  }
  return out;
}
