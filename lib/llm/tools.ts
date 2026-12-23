import { addLead } from "../leads-store";
import { createRecord } from "../airtable";
import { notifyLead } from "../resend";
import { getPricing } from "./pricing-data";
import { availableDays, MIN_LEAD_HOURS, HORIZON_DAYS, BREAK_MINUTES } from "../availability";
import { createBooking, cancelBooking } from "../booking-service";
import type { SessionState, Choice } from "./session-state";

/** What a tool may read and leave behind for this conversation. */
export type ToolContext = {
  state: SessionState;
  /** Buttons to show under the agent's reply. The last tool to set them wins. */
  choices?: Choice[];
};

export type ToolDef = {
  name: string;
  description: string;
  input_schema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
};

export const TOOLS: ToolDef[] = [
  {
    name: "get_pricing",
    description:
      "Get swenlly's price range for a service. Call before quoting any price. service is one of: agents, crm, forms, automations, systems. Omit service to get all ranges.",
    input_schema: {
      type: "object",
      properties: {
        service: {
          type: "string",
          enum: ["agents", "crm", "forms", "automations", "systems"],
          description: "The service to price",
        },
      },
    },
  },
  {
    name: "offer_times",
    description:
      `Show the visitor real open meeting times from swenlly's calendar AS CLICKABLE BUTTONS. This is the only way to offer times — never type times or dates in your text, and never pick a time for the visitor. ` +
      `Call it without "day" to show the open DAYS as buttons. When the visitor picks a day, call it again with that day (YYYY-MM-DD, from the day buttons in the conversation record) to show that day's open TIMES as buttons. ` +
      `Every slot shown already honours the calendar rules (${MIN_LEAD_HOURS}h notice, up to ${HORIZON_DAYS} days ahead, working hours, no Shabbat or holidays, a ${BREAK_MINUTES}-minute break between meetings). ` +
      `After calling it, write ONE short line such as "באיזה יום נוח לך?" or "איזו שעה מתאימה?" — the buttons appear under it.`,
    input_schema: {
      type: "object",
      properties: {
        day: { type: "string", description: "YYYY-MM-DD. Omit to show the open days." },
      },
    },
  },
  {
    name: "cancel_meeting",
    description:
      "Cancel the meeting that was booked earlier in THIS conversation (see the conversation record). Removes it from the calendar and emails a cancellation. Call it only when the visitor clearly asked to cancel.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "book_meeting",
    description:
      "Actually book the meeting in swenlly's calendar, create its Google Meet link and send the confirmation emails. This performs the booking — do not claim a meeting is booked unless this tool returned success. " +
      "Call it only after the visitor clicked (or wrote) one of the time buttons from offer_times. Collect every required field from the visitor first; never invent any of them. slot_iso must be copied exactly from the conversation record.",
    input_schema: {
      type: "object",
      properties: {
        slot_iso: { type: "string", description: "Exact slot_iso of the time the visitor picked, from the conversation record" },
        name: { type: "string", description: "Contact full name" },
        phone: { type: "string", description: "Contact phone number" },
        email: { type: "string", description: "Contact email address" },
        business: { type: "string", description: "Business name" },
        field: { type: "string", description: "Business field/industry (optional)" },
        topic: { type: "string", description: "What the visitor wants to talk about" },
      },
      required: ["slot_iso", "name", "phone", "email", "business", "topic"],
    },
  },
  {
    name: "capture_lead",
    description:
      "Actually record an enquiry and email it to swenlly so they can call the visitor back. This performs the action — do not claim details were passed on unless this tool returned success. Only call after the visitor agreed to share their details.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string" },
        phone: { type: "string" },
        email: { type: "string" },
        business: { type: "string", description: "Business name, if given" },
        interest: { type: "string", description: "What they're interested in, in their own words" },
      },
      required: ["name", "phone"],
    },
  },
];

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

/** Executes a tool call on the server. Returns a short string result for the model. */
export async function runTool(
  name: string,
  input: Record<string, unknown>,
  locale: string,
  ctx: ToolContext
): Promise<string> {
  try {
    if (name === "get_pricing") {
      return JSON.stringify(getPricing(str(input.service) || undefined));
    }

    if (name === "offer_times") {
      const days = await availableDays(new Date(), locale);
      if (!days.length) {
        ctx.state.offered = [];
        return "No open slots in the next two weeks. Tell the visitor, and offer to take their details instead with capture_lead.";
      }
      const day = str(input.day);
      if (!day) {
        const shown = days.slice(0, 8);
        ctx.state.offered = [];
        ctx.state.days = shown.map((d) => ({ day: d.day, label: d.label }));
        ctx.choices = shown.map((d) => ({ label: d.label, value: d.label }));
        return (
          `Day buttons shown: ${shown.map((d) => `${d.label} = ${d.day}`).join("; ")}. ` +
          "Write one short line asking which day suits them. Do not list the days in your text. When they pick one, call offer_times with that day's YYYY-MM-DD."
        );
      }
      const found = days.find((d) => d.day === day);
      if (!found) {
        ctx.state.days = days.slice(0, 8).map((d) => ({ day: d.day, label: d.label }));
        ctx.choices = days.slice(0, 8).map((d) => ({ label: d.label, value: d.label }));
        return `That day has no open times. Day buttons shown again: ${days.slice(0, 8).map((d) => `${d.label} = ${d.day}`).join("; ")}. Say so in one short line.`;
      }
      ctx.state.days = [];
      ctx.state.offered = found.slots.map((sl) => ({ iso: sl.iso, label: `${found.label} · ${sl.time}` }));
      ctx.choices = ctx.state.offered.map((o) => ({ label: o.label.split(" · ").pop() || o.label, value: o.label }));
      return (
        `Time buttons shown for ${found.label}: ${ctx.state.offered.map((o) => `${o.label} → ${o.iso}`).join("; ")}. ` +
        "Write one short line asking which time suits them. Do not list the times in your text. When they pick one, call book_meeting with its exact slot_iso."
      );
    }

    if (name === "cancel_meeting") {
      const booking = [...ctx.state.bookings].reverse().find((x) => x.status === "confirmed");
      if (!booking) {
        return "FAILED — there is no booked meeting in this conversation to cancel. Tell the visitor that the meeting from the email can be cancelled with the link in that email, or that you can pass the request on with capture_lead.";
      }
      const result = await cancelBooking(booking.token, locale);
      if (!result.ok) {
        return `FAILED — the meeting was NOT cancelled. Reason: ${result.error} Tell the visitor exactly this, and that they can use the cancel link in their confirmation email.`;
      }
      booking.status = "cancelled";
      return `CANCELLED. The meeting for ${booking.slotLabel} is cancelled and a cancellation email was sent to ${booking.email}. Confirm this to the visitor in one or two short sentences.`;
    }

    if (name === "book_meeting") {
      const missing = ["slot_iso", "name", "phone", "email", "business", "topic"].filter(
        (k) => !str(input[k])
      );
      if (missing.length) {
        return `FAILED — nothing was booked. Ask the visitor for: ${missing.join(", ")}. Do not tell them the meeting is set.`;
      }
      const result = await createBooking({
        slot: str(input.slot_iso),
        name: str(input.name),
        phone: str(input.phone),
        email: str(input.email),
        business: str(input.business),
        field: str(input.field),
        topic: str(input.topic),
        locale,
        source: "agent",
      });
      if (!result.ok) {
        return `FAILED — nothing was booked. Reason: ${result.error} Tell the visitor exactly this, and call offer_times again to show other times.`;
      }
      ctx.state.offered = [];
      ctx.state.bookings.push({
        id: result.booking.id,
        token: result.booking.token,
        slotLabel: result.booking.slotLabel,
        email: result.booking.email,
        status: "confirmed",
      });
      return (
        `BOOKED. The meeting is in the calendar for ${result.booking.slotLabel} and a confirmation email was sent to ${result.booking.email}. ` +
        (result.booking.meetLink
          ? "A Google Meet link was created and is in that email. Do not paste the link into the chat — tell the visitor it is in their inbox."
          : "No Meet link was created this time; the email says the call link will follow.") +
        " Tell the visitor the date and time, and that a confirmation is on its way."
      );
    }

    if (name === "capture_lead") {
      const lead = {
        name: str(input.name),
        phone: str(input.phone),
        email: str(input.email),
        message: [str(input.business) && `עסק: ${str(input.business)}`, str(input.interest) && `מתעניין ב: ${str(input.interest)}`]
          .filter(Boolean)
          .join(" · "),
        source: "agent",
      };
      if (!lead.name || !lead.phone) {
        return "FAILED — nothing was sent. Ask for a name and a phone number first.";
      }
      await addLead({ kind: "chat", name: lead.name, phone: lead.phone, email: lead.email || undefined, message: lead.message || undefined });
      const stored = await createRecord("Leads", {
        ...lead,
        locale,
        status: "New",
        createdAt: new Date().toISOString(),
      });
      const mailed = await notifyLead(lead);
      if (stored.ok || mailed) ctx.state.leadSent = true;
      if (!stored.ok && !mailed) {
        console.error("[agent tool capture_lead] LOST — no store and no email", { phone: lead.phone });
        return "FAILED — the enquiry was not saved. Apologise and give the visitor swenlly's email (info@swenlly.com) instead. Do not say it was passed on.";
      }
      return mailed
        ? "SENT. The enquiry was emailed to swenlly. Confirm to the visitor that someone will get back to them."
        : "SAVED. The enquiry is recorded in swenlly's system (the email notification did not go out). Confirm to the visitor that someone will get back to them.";
    }

    return `Unknown tool: ${name}`;
  } catch (err) {
    console.error(`[agent tool ${name}] failed`, err);
    return "FAILED — the action did not happen because of a server error. Tell the visitor and offer swenlly's email (info@swenlly.com) instead.";
  }
}
