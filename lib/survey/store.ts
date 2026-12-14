// The survey's counts — a small JSON file on the same volume as bookings.json.
//
// Not a database, and on purpose it holds no personal details at all: no names,
// no emails, no IPs. Only how many people came, what they picked, whether they
// went on to leave their details, where they came from (?src=…) and share
// codes (?ref=…). Names and emails go to the notification email and to
// MailerLite, never here — a share code is matched to a person through the
// "new submission" email that carries it.

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { dayKey } from "../time";

/** A choice made on step 1. `completed` once the same visitor left an email. */
export type Answer = {
  id: string;
  at: string;
  choices: string[];
  other?: string;
  completedAt?: string;
  /** Where the visitor came from: the link's ?src=, or "share" for a ?ref= link. */
  source?: string;
  /** The share code whose link brought this visitor, if any. */
  referredBy?: string;
  /** This participant's own share code, given once they finish. */
  refCode?: string;
  /** Set once a daily report has listed this answer, so none is listed twice. */
  reportedAt?: string;
};

type DayStats = { visits: number; unique: number };

type FileShape = {
  version: 1;
  days: Record<string, DayStats>;
  /** Visits per source, for the whole campaign. */
  sources?: Record<string, number>;
  answers: Answer[];
  /** When the last daily report went out. */
  lastReportAt?: string;
  /** Visit totals at that moment, so the next report shows only what is new. */
  reportedVisits?: number;
  reportedUnique?: number;
};

export type SurveyData = FileShape;

function storePath(): string {
  return path.join(process.env.DATA_DIR || path.join(process.cwd(), "data"), "survey.json");
}

let cache: FileShape | null = null;
// Every change runs through this chain, so two requests at once cannot each
// read the file, change it, and have the second write erase the first.
let queue: Promise<unknown> = Promise.resolve();

async function load(): Promise<FileShape> {
  if (cache) return cache;
  try {
    cache = JSON.parse(await readFile(/*turbopackIgnore: true*/ storePath(), "utf8")) as FileShape;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
      // A corrupt file must not be overwritten by an empty one — that would
      // silently wipe the campaign's results.
      console.error("[survey] could not read the store", err);
      throw err;
    }
    cache = { version: 1, days: {}, answers: [] };
  }
  cache.days ||= {};
  cache.answers ||= [];
  return cache;
}

async function persist(data: FileShape): Promise<void> {
  const file = storePath();
  await mkdir(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(/*turbopackIgnore: true*/ tmp, JSON.stringify(data), "utf8");
  await rename(/*turbopackIgnore: true*/ tmp, file);
}

function change<T>(fn: (data: FileShape) => T): Promise<T> {
  const run = queue.then(async () => {
    const data = await load();
    const out = fn(data);
    await persist(data);
    return out;
  });
  queue = run.catch(() => undefined);
  return run;
}

export function recordVisit(firstToday: boolean, source?: string): Promise<void> {
  return change((d) => {
    const src = source || "direct";
    d.sources ||= {};
    d.sources[src] = (d.sources[src] || 0) + 1;
    const k = dayKey(new Date());
    const day = (d.days[k] ||= { visits: 0, unique: 0 });
    day.visits++;
    if (firstToday) day.unique++;
  });
}

export type Origin = { source?: string; referredBy?: string };

export function recordChoice(choices: string[], other?: string, origin: Origin = {}): Promise<string> {
  return change((d) => {
    const id = randomBytes(9).toString("hex");
    d.answers.push({
      id,
      at: new Date().toISOString(),
      choices,
      other: other || undefined,
      source: origin.source || undefined,
      referredBy: origin.referredBy || undefined,
    });
    return id;
  });
}

/** Short, unambiguous share codes: no 0/o, 1/l/i. */
const CODE_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
function newCode(taken: Set<string>): string {
  for (;;) {
    const bytes = randomBytes(6);
    const code = [...bytes].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
    if (!taken.has(code)) return code;
  }
}

/** Is this a share code some participant actually holds? */
export async function codeExists(code: string): Promise<boolean> {
  await queue;
  return (await load()).answers.some((a) => a.refCode === code);
}

/** Marks a step-1 choice as finished. Returns it, or null for an unknown id. */
/** Marks a step-1 choice as finished and gives it a share code. Returns it,
 *  or null for an unknown id. */
export function completeChoice(id: string, origin: Origin = {}): Promise<Answer | null> {
  return change((d) => {
    const a = d.answers.find((x) => x.id === id);
    if (!a) return null;
    a.completedAt ||= new Date().toISOString();
    a.source ||= origin.source || undefined;
    a.referredBy ||= origin.referredBy || undefined;
    a.refCode ||= newCode(new Set(d.answers.map((x) => x.refCode).filter(Boolean) as string[]));
    return { ...a };
  });
}

export async function snapshot(): Promise<FileShape> {
  await queue;
  return structuredClone(await load());
}

export function visitTotals(d: FileShape): { visits: number; unique: number } {
  let visits = 0;
  let unique = 0;
  for (const day of Object.values(d.days)) {
    visits += day.visits;
    unique += day.unique;
  }
  return { visits, unique };
}

export function markReported(at: Date, answerIds: string[], totals: { visits: number; unique: number }): Promise<void> {
  return change((d) => {
    const iso = at.toISOString();
    const ids = new Set(answerIds);
    for (const a of d.answers) if (ids.has(a.id)) a.reportedAt = iso;
    d.lastReportAt = iso;
    d.reportedVisits = totals.visits;
    d.reportedUnique = totals.unique;
  });
}
