// Google Calendar, for two things: a Meet link per meeting, and Tamar's own
// busy time, so that blocking an hour in her calendar keeps it off the site.
//
// Authentication is an OAuth refresh token for the account whose calendar the
// meetings belong to. That is deliberate — a service account can only mint Meet
// links by impersonating a real user through domain-wide delegation, which needs
// Google Workspace and an admin. A refresh token works on a plain Gmail account
// too, and `npm run google:token` walks through minting one.
//
// Everything here degrades: with no credentials, or with Google down, the
// booking still goes through and the emails simply carry no link.

import { SLOT_MINUTES } from "./availability";
import { TZ, fromWall } from "./time";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://www.googleapis.com/calendar/v3";

export type MeetEvent = { meetLink: string; eventId: string };

function config() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) return null;
  return {
    clientId,
    clientSecret,
    refreshToken,
    calendarId: process.env.GOOGLE_CALENDAR_ID || "primary",
  };
}

export function googleCalendarConfigured(): boolean {
  return config() !== null;
}

// Access tokens last an hour; minting one per booking would be a wasted round
// trip. Cached in the process with a minute of slack before expiry.
let cached: { token: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string | null> {
  const cfg = config();
  if (!cfg) return null;
  if (cached && Date.now() < cached.expiresAt) return cached.token;
  try {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        refresh_token: cfg.refreshToken,
        grant_type: "refresh_token",
      }),
      cache: "no-store",
    });
    if (!res.ok) {
      // A revoked or expired refresh token lands here. Loud, because the fix is
      // to mint a new one — nothing retries its way out of this.
      console.error("[google] token refresh failed", res.status, await res.text());
      return null;
    }
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) return null;
    cached = {
      token: data.access_token,
      expiresAt: Date.now() + Math.max(60, (data.expires_in ?? 3600) - 60) * 1000,
    };
    return cached.token;
  } catch (err) {
    console.error("[google] token refresh error", err);
    return null;
  }
}

/**
 * Creates the calendar event with a Meet conference attached.
 * Returns null — never throws — when Google is unconfigured or unreachable.
 */
export async function createMeetEvent(input: {
  start: Date;
  business: string;
  name: string;
  email: string;
  phone: string;
  topic: string;
  field?: string;
}): Promise<MeetEvent | null> {
  const cfg = config();
  if (!cfg) return null;
  const token = await accessToken();
  if (!token) return null;

  const end = new Date(input.start.getTime() + SLOT_MINUTES * 60_000);
  const description = [
    `עסק: ${input.business}`,
    input.field ? `תחום: ${input.field}` : "",
    `נושא: ${input.topic}`,
    `איש קשר: ${input.name} · ${input.phone} · ${input.email}`,
    "",
    "נקבע דרך swenlly.com",
  ]
    .filter(Boolean)
    .join("\n");

  const body = {
    summary: `שיחת ייעוץ · סוונלי ו${input.business || input.name}`,
    description,
    start: { dateTime: input.start.toISOString(), timeZone: TZ },
    end: { dateTime: end.toISOString(), timeZone: TZ },
    attendees: input.email ? [{ email: input.email, displayName: input.name }] : [],
    conferenceData: {
      createRequest: {
        // Google dedupes on this, so a retry of the same booking reuses the
        // same conference instead of creating a second one.
        requestId: `swenlly-${input.start.getTime()}`,
        conferenceSolutionKey: { type: "hangoutsMeet" },
      },
    },
    reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 60 }] },
  };

  try {
    // sendUpdates=none: swenlly sends its own confirmation and reminder, and two
    // invitations for one meeting is worse than none.
    const res = await fetch(
      `${API}/calendars/${encodeURIComponent(cfg.calendarId)}/events` +
        `?conferenceDataVersion=1&sendUpdates=none`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
      }
    );
    if (!res.ok) {
      console.error("[google] event create failed", res.status, await res.text());
      return null;
    }
    const data = (await res.json()) as {
      id?: string;
      hangoutLink?: string;
      conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] };
    };
    const link =
      data.hangoutLink ||
      data.conferenceData?.entryPoints?.find((e) => e.entryPointType === "video")?.uri ||
      "";
    if (!data.id || !link) {
      console.error("[google] event created without a Meet link", { id: data.id });
      return data.id ? { eventId: data.id, meetLink: "" } : null;
    }
    return { eventId: data.id, meetLink: link };
  } catch (err) {
    console.error("[google] event create error", err);
    return null;
  }
}

/**
 * Moves an existing event to a new time. A PATCH leaves conferenceData alone, so
 * the meeting keeps the same Meet link and anyone holding it can still join.
 */
export async function moveEvent(eventId: string, start: Date): Promise<boolean> {
  const cfg = config();
  if (!cfg || !eventId) return false;
  const token = await accessToken();
  if (!token) return false;
  const end = new Date(start.getTime() + SLOT_MINUTES * 60_000);
  try {
    const res = await fetch(
      `${API}/calendars/${encodeURIComponent(cfg.calendarId)}/events/${encodeURIComponent(eventId)}` +
        `?sendUpdates=none`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          start: { dateTime: start.toISOString(), timeZone: TZ },
          end: { dateTime: end.toISOString(), timeZone: TZ },
        }),
        cache: "no-store",
      }
    );
    if (!res.ok) {
      console.error("[google] event move failed", res.status, await res.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error("[google] event move error", err);
    return false;
  }
}

/** Removes an event — a cancelled meeting, or one that lost a race. */
export async function deleteEvent(eventId: string): Promise<void> {
  const cfg = config();
  if (!cfg || !eventId) return;
  const token = await accessToken();
  if (!token) return;
  try {
    const res = await fetch(
      `${API}/calendars/${encodeURIComponent(cfg.calendarId)}/events/${encodeURIComponent(eventId)}`,
      { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
    );
    // 410 means it is already gone, which is the outcome we wanted anyway.
    if (!res.ok && res.status !== 410) {
      console.error("[google] event delete failed", res.status, await res.text());
    }
  } catch (err) {
    console.error("[google] event delete error", err);
  }
}


// ── Busy time ───────────────────────────────────────────────────────────────
//
// The way to make an hour unbookable is to be busy in Google Calendar — the
// calendar Tamar already lives in, on her phone and her laptop, rather than a
// second place she would have to remember. Anything on the connected calendar
// that Google shows as busy keeps the overlapping slots off the site, and off
// what the agent offers, within a couple of minutes.
//
// Read with events.list rather than the free/busy endpoint, because the refresh
// token was minted for `calendar.events` and free/busy wants a wider scope.
// Using what the token already allows means nobody has to sign in to Google
// again for this to work.

export type Busy = { start: number; end: number };

const DAY_MS = 24 * 60 * 60 * 1000;
/** Long enough that a page of visitors costs one Google call, short enough that
 *  "I just blocked tomorrow morning" shows up before anyone books it. */
const BUSY_TTL_MS = 2 * 60 * 1000;

let busyCache: { at: number; from: number; to: number; list: Busy[] } | null = null;
let busyHealth: { ok: boolean | null; checkedAt: string | null; blocks: number; error?: string } = {
  ok: null,
  checkedAt: null,
  blocks: 0,
};

/** For /api/health: is the calendar actually being read, and what came back. */
export function busyStatus() {
  return { connected: googleCalendarConfigured(), ...busyHealth };
}

type GEvent = {
  status?: string;
  transparency?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  attendees?: { self?: boolean; responseStatus?: string }[];
};

/** "2026-10-12" as midnight in Israel, which is what an all-day event means. */
function israelMidnight(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return fromWall(y, m, d, 0, 0).getTime();
}

function toBusy(ev: GEvent): Busy | null {
  if (ev.status === "cancelled") return null;
  // "Show as: Free". Google defaults all-day events to this, which is why a
  // birthday or a reminder on the calendar does not close the whole day.
  if (ev.transparency === "transparent") return null;
  // An invitation she declined is not time she is spending.
  if (ev.attendees?.some((a) => a.self && a.responseStatus === "declined")) return null;

  const start = ev.start?.dateTime ? Date.parse(ev.start.dateTime)
    : ev.start?.date ? israelMidnight(ev.start.date) : NaN;
  const end = ev.end?.dateTime ? Date.parse(ev.end.dateTime)
    : ev.end?.date ? israelMidnight(ev.end.date) : NaN;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return { start, end };
}

/**
 * Busy intervals on the connected calendar between `from` and `to`.
 *
 * Never throws and never blocks a booking on Google's account: with no
 * credentials it returns nothing, and if Google fails it returns the last list
 * it had (or nothing). Failing open is the right way round here — the store
 * still stops two clients taking the same slot; this only adds Tamar's own
 * appointments on top.
 */
export async function busyTimes(from: Date, to: Date): Promise<Busy[]> {
  const cfg = config();
  if (!cfg) return [];
  const now = Date.now();
  if (
    busyCache &&
    now - busyCache.at < BUSY_TTL_MS &&
    from.getTime() >= busyCache.from &&
    to.getTime() <= busyCache.to
  ) {
    return busyCache.list;
  }

  // One wide fetch, so every availability request for the next two minutes is
  // served from memory whatever window it asks about.
  const winFrom = new Date(Math.min(from.getTime(), now) - DAY_MS);
  const winTo = new Date(Math.max(to.getTime(), now + 16 * DAY_MS) + 2 * DAY_MS);

  const token = await accessToken();
  if (!token) {
    busyHealth = { ...busyHealth, ok: false, error: "no access token — see the [google] log line" };
    return busyCache?.list ?? [];
  }

  try {
    const list: Busy[] = [];
    let pageToken: string | undefined;
    // A cap on pages, not on events: a calendar with more than 2,000 events in
    // three weeks is a bug somewhere, and this should not loop on it forever.
    for (let page = 0; page < 8; page++) {
      const q = new URLSearchParams({
        timeMin: winFrom.toISOString(),
        timeMax: winTo.toISOString(),
        singleEvents: "true",
        orderBy: "startTime",
        maxResults: "250",
        fields: "items(status,transparency,start,end,attendees(self,responseStatus)),nextPageToken",
      });
      if (pageToken) q.set("pageToken", pageToken);
      const res = await fetch(
        `${API}/calendars/${encodeURIComponent(cfg.calendarId)}/events?${q}`,
        { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
      );
      if (!res.ok) throw new Error(`events.list ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const data = (await res.json()) as { items?: GEvent[]; nextPageToken?: string };
      for (const ev of data.items ?? []) {
        const b = toBusy(ev);
        if (b) list.push(b);
      }
      pageToken = data.nextPageToken;
      if (!pageToken) break;
    }
    busyCache = { at: now, from: winFrom.getTime(), to: winTo.getTime(), list };
    busyHealth = { ok: true, checkedAt: new Date(now).toISOString(), blocks: list.length };
    return list;
  } catch (err) {
    console.error("[google] reading busy time failed", err);
    busyHealth = { ...busyHealth, ok: false, error: String(err).slice(0, 200) };
    return busyCache?.list ?? [];
  }
}

/** Does a meeting starting at `startMs` overlap any of these? */
export function overlapsBusy(startMs: number, busy: Busy[]): boolean {
  const endMs = startMs + SLOT_MINUTES * 60_000;
  return busy.some((b) => b.start < endMs && b.end > startMs);
}
