// Every lead in one place, for the owner's leads page: a claude.ai artifact that
// reads and updates them through app/api/leads/mcp/[key]. A JSON file beside
// bookings.json, on the same volume. Unlike survey.json it does hold personal
// details, so it leaves the server only through that keyed address.

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { createHash, randomBytes } from "node:crypto";
import path from "node:path";

export const LEAD_STATUSES = ["new", "contacted", "interested", "customer", "closed"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type LeadKind = "survey" | "contact" | "chat" | "meeting" | "newsletter" | "manual";

export type Lead = {
  id: string;
  kind: LeadKind;
  createdAt: string;
  name?: string;
  email?: string;
  phone?: string;
  /** What they want: the survey choice, or the meeting's time and topic. */
  detail?: string;
  message?: string;
  /** Where they came from: a campaign's src, "email", a referral. */
  source?: string;
  /** Agreed to receive mailings. */
  consent?: boolean;
  status: LeadStatus;
  note?: string;
  updatedAt?: string;
  /** A meeting's time as last read from the bookings, so that an edited one is
   *  replaced only when the meeting itself moves. */
  synced?: string;
};

export type LeadFields = Partial<Pick<Lead, "name" | "email" | "phone" | "detail" | "message" | "source" | "status" | "note">>;

type NewLead = Omit<Lead, "id" | "status" | "note" | "updatedAt" | "createdAt" | "synced"> & { id?: string; createdAt?: string };
type FileShape = {
  version: 1;
  leads: Lead[];
  /** Hashes of deleted leads that the import would otherwise bring back. */
  skip?: string[];
};

/** The privacy policy promises enquiries are not kept beyond this. */
const RETENTION_MS = 3 * 365 * 24 * 60 * 60_000;

function storePath(): string {
  return path.join(process.env.DATA_DIR || path.join(process.cwd(), "data"), "leads.json");
}

// Shared across route bundles, so two of them cannot each hold their own copy
// of the file and overwrite the other's leads.
type Shared = { cache: FileShape | null; queue: Promise<unknown> };
const g = globalThis as typeof globalThis & { __leads?: Shared };
const shared: Shared = (g.__leads ||= { cache: null, queue: Promise.resolve() });

async function load(): Promise<FileShape> {
  if (shared.cache) return shared.cache;
  try {
    shared.cache = JSON.parse(await readFile(/*turbopackIgnore: true*/ storePath(), "utf8")) as FileShape;
  } catch (err) {
    // A corrupt file must not be overwritten by an empty one.
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    shared.cache = { version: 1, leads: [] };
  }
  return shared.cache;
}

function change<T>(fn: (leads: Lead[], file: FileShape) => T): Promise<T> {
  const run = shared.queue.then(async () => {
    const before = await load();
    const next = structuredClone(before);
    const out = fn(next.leads, next);
    if (JSON.stringify(next) === JSON.stringify(before)) return out;
    const cutoff = Date.now() - RETENTION_MS;
    next.leads = next.leads.filter((l) => !(Date.parse(l.createdAt) < cutoff));
    const file = storePath();
    await mkdir(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await writeFile(/*turbopackIgnore: true*/ tmp, JSON.stringify(next), { encoding: "utf8", mode: 0o600 });
    await rename(/*turbopackIgnore: true*/ tmp, file);
    shared.cache = next;
    return out;
  });
  shared.queue = run.catch(() => undefined);
  return run;
}

const same = (a?: string, b?: string) => Boolean(a && b && a.toLowerCase() === b.toLowerCase());

/** One survey row and one newsletter row per person; everything else is a new
 *  enquiry every time. */
function existing(leads: Lead[], n: NewLead): Lead | undefined {
  if (n.id) {
    const byId = leads.find((l) => l.id === n.id);
    if (byId) return byId;
  }
  return n.kind === "survey" || n.kind === "newsletter" ? leads.find((l) => l.kind === n.kind && same(l.email, n.email)) : undefined;
}

/** What the import would find this lead by, hashed: a deleted person's address
 *  is not kept. */
function importKey(l: { id?: string; kind: LeadKind; email?: string }): string | null {
  const k = l.kind === "meeting" ? l.id : l.kind === "survey" && l.email ? `survey:${l.email.toLowerCase()}` : null;
  return k ? createHash("sha256").update(k).digest("hex") : null;
}

function skipImport(file: FileShape, l: Lead): void {
  const k = importKey(l);
  if (k && !file.skip?.includes(k)) (file.skip ||= []).push(k);
}

/** Never throws and never blocks the visitor: the emails still carry the lead. */
export async function addLead(n: NewLead): Promise<void> {
  try {
    await change((leads) => {
      const old = existing(leads, n);
      const given = Object.fromEntries(Object.entries(n).filter(([k, v]) => k !== "id" && v !== undefined && v !== ""));
      if (old) Object.assign(old, given);
      else leads.push({ status: "new", createdAt: new Date().toISOString(), ...given, id: n.id || randomBytes(8).toString("hex") } as Lead);
    });
  } catch (err) {
    console.error("[leads] not saved", err);
  }
}

/** Brings in leads that live elsewhere. Known ones are left as they are, except
 *  a meeting, whose time can change. */
export function importLeads(items: NewLead[]): Promise<void> {
  return change((leads, file) => {
    const skip = new Set(file.skip);
    for (const n of items) {
      if (skip.has(importKey(n) || "")) continue;
      const old = existing(leads, n);
      if (!old) leads.push({ ...n, id: n.id || randomBytes(8).toString("hex"), status: "new", createdAt: n.createdAt || new Date().toISOString() });
      else if (n.kind === "meeting" && (old.synced ?? old.detail) !== n.detail) {
        old.detail = n.detail;
        old.synced = n.detail;
      }
    }
  });
}

export async function listLeads(): Promise<Lead[]> {
  await shared.queue;
  return [...(await load()).leads].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function updateLead(id: string, patch: LeadFields): Promise<Lead | null> {
  return change((leads, file) => {
    const l = leads.find((x) => x.id === id);
    if (!l) return null;
    if (l.kind === "meeting") l.synced ??= l.detail;
    // MailerLite still has the old address.
    if (patch.email !== undefined && !same(patch.email, l.email)) skipImport(file, l);
    for (const [k, v] of Object.entries(patch)) if (v !== undefined) Object.assign(l, { [k]: v || undefined });
    l.updatedAt = new Date().toISOString();
    return { ...l };
  });
}

/** A lead the owner typed in. `id` comes from the page, so a retry after a lost
 *  reply does not add it twice. */
export function createLead(id: string, fields: LeadFields): Promise<Lead> {
  return change((leads) => {
    const old = leads.find((l) => l.id === id);
    if (old) return { ...old };
    const given = Object.fromEntries(Object.entries(fields).filter(([, v]) => v));
    const lead: Lead = { status: "new", ...given, id, kind: "manual", createdAt: new Date().toISOString() };
    leads.push(lead);
    return { ...lead };
  });
}

export function deleteLead(id: string): Promise<boolean> {
  return change((leads, file) => {
    const i = leads.findIndex((l) => l.id === id);
    if (i < 0) return false;
    skipImport(file, leads[i]);
    leads.splice(i, 1);
    return true;
  });
}
