// MailerLite adapter: adds a subscriber to a group. Upsert, so someone already
// on the list keeps their other groups and simply joins this one too.
// No-ops (logs) when MAILERLITE_API_KEY is missing, like the other adapters.

const API = "https://connect.mailerlite.com/api";

/** The survey's group in MailerLite: "סקר העסקים | דצמבר 26". */
export const SURVEY_GROUP_ID = process.env.MAILERLITE_SURVEY_GROUP_ID || "206786294663087506";

/** Custom field holding what the person chose, so a later campaign can be sent
 *  to everyone who asked for a given konz. Created on first use if missing. */
const CHOICE_FIELD_NAME = "Survey konz";
const CHOICE_FIELD_KEY = "survey_konz";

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

let fieldReady: Promise<boolean> | null = null;

async function ensureChoiceField(): Promise<boolean> {
  try {
    const res = await call(`/fields?limit=100&filter[keyword]=${encodeURIComponent("konz")}`);
    if (res.ok) {
      const body = (await res.json()) as { data?: { key?: string }[] };
      if (body.data?.some((f) => f.key === CHOICE_FIELD_KEY)) return true;
    }
    const made = await call("/fields", {
      method: "POST",
      body: JSON.stringify({ name: CHOICE_FIELD_NAME, type: "text" }),
    });
    if (!made.ok) console.error("[mailerlite] could not create the choice field", made.status, await made.text());
    return made.ok;
  } catch (err) {
    console.error("[mailerlite] field check failed", err);
    return false;
  }
}

export function mailerliteConfigured(): boolean {
  return Boolean(key());
}

export async function addSubscriber(s: {
  email: string;
  name?: string;
  phone?: string;
  choice?: string;
  groupId?: string;
}): Promise<boolean> {
  if (!key()) {
    console.warn("[mailerlite] MAILERLITE_API_KEY not set — subscriber skipped");
    return false;
  }
  // Retried on the next signup if it failed, rather than cached as a failure.
  fieldReady ||= ensureChoiceField().then((ok) => {
    if (!ok) fieldReady = null;
    return ok;
  });
  const withChoice = await fieldReady;

  const fields: Record<string, string> = {};
  if (s.name) fields.name = s.name;
  if (s.phone) fields.phone = s.phone;
  if (s.choice && withChoice) fields[CHOICE_FIELD_KEY] = s.choice.slice(0, 1000);

  try {
    const res = await call("/subscribers", {
      method: "POST",
      body: JSON.stringify({
        email: s.email,
        fields,
        groups: [s.groupId || SURVEY_GROUP_ID],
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
