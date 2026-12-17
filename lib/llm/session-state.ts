// What the agent has already DONE in a conversation.
//
// The browser sends back only the visible text of the chat, so every tool
// result (the slots it looked up, the meeting it booked) used to vanish after
// the turn that produced it. The next turn the agent no longer knew it had
// booked anything, and told the visitor the meeting did not exist while the
// confirmation email sat in their inbox. The facts live here instead, keyed by
// the chat's session id, and are put back into the system prompt every turn.

export type OfferedSlot = { iso: string; label: string };

export type AgentBooking = {
  id: string;
  token: string;
  slotLabel: string;
  email: string;
  status: "confirmed" | "cancelled";
};

export type SessionState = {
  /** The time buttons last shown to the visitor, label → exact slot. */
  offered: OfferedSlot[];
  /** The day buttons last shown, label → YYYY-MM-DD for offer_times. */
  days: { day: string; label: string }[];
  /** Meetings booked in this chat, newest last. */
  bookings: AgentBooking[];
  /** Details sent to swenlly with capture_lead. */
  leadSent: boolean;
  lastAt: number;
};

/** Buttons the visitor can click under the agent's last message. */
export type Choice = { label: string; value: string };

const TTL_MS = 6 * 60 * 60 * 1000;
const MAX_LIVE = 1000;

const KEY = Symbol.for("swenlly.agentSessionState");
type Holder = { [KEY]?: Map<string, SessionState> };

function store(): Map<string, SessionState> {
  const holder = globalThis as unknown as Holder;
  if (!holder[KEY]) holder[KEY] = new Map();
  return holder[KEY]!;
}

export function sessionState(id: string): SessionState {
  const all = store();
  const now = Date.now();
  let s = all.get(id);
  if (!s) {
    // Drop stale ones before adding, so the map cannot grow without bound.
    for (const [k, v] of all) if (now - v.lastAt > TTL_MS) all.delete(k);
    if (all.size >= MAX_LIVE) {
      const oldest = [...all.entries()].sort((a, b) => a[1].lastAt - b[1].lastAt)[0];
      if (oldest) all.delete(oldest[0]);
    }
    s = { offered: [], days: [], bookings: [], leadSent: false, lastAt: now };
    all.set(id, s);
  }
  s.lastAt = now;
  return s;
}

/** The facts, written for the system prompt. Empty when nothing happened yet. */
export function describeState(s: SessionState): string {
  const lines: string[] = [];
  for (const b of s.bookings) {
    lines.push(
      b.status === "confirmed"
        ? `- A meeting IS BOOKED for ${b.slotLabel} (booking ${b.id}). The confirmation email went to ${b.email}. This is real: never say it was not booked. To cancel it, call cancel_meeting.`
        : `- The meeting for ${b.slotLabel} (booking ${b.id}) was booked and then CANCELLED at the visitor's request. A cancellation email was sent.`
    );
  }
  if (s.leadSent) lines.push("- The visitor's details were already passed on to swenlly with capture_lead.");
  if (s.days.length) {
    lines.push(
      "- Day buttons shown to the visitor (label → day to pass to offer_times):",
      ...s.days.map((d) => `  • ${d.label} → ${d.day}`)
    );
  }
  if (s.offered.length) {
    lines.push(
      "- Time buttons currently shown to the visitor (label → slot_iso to pass to book_meeting):",
      ...s.offered.map((o) => `  • ${o.label} → ${o.iso}`)
    );
  }
  if (!lines.length) return "";
  return `\n\n## What already happened in THIS conversation (server record — always true, trust it over your memory)\n${lines.join("\n")}`;
}
