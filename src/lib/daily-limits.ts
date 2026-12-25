import { randomUUID } from "node:crypto";
import { z } from "zod";
import { todayInIndia } from "./dates";

/** How often a day the live site may use paid services (CLAUDE.md, section 6). After that it offers the sample letters, self-check or the phone's own voice. */
export const DAILY_LIMITS = { photos: 40, practices: 15, readAloud: 20 };
/** The counters' names in the store. Giving one a new name starts it again from zero, for everyone. */
const COUNTERS = { photos: "photos", practices: "voice-practices", readAloud: "read-aloud" };
/** One practice has at most 6 questions. This leaves room for answers that weren't heard the first time. */
export const TRIES_PER_PRACTICE = 12;

const KEEP_COUNT = 2 * 24 * 60 * 60;
const KEEP_PRACTICE = 60 * 60;
const today = (kind: keyof typeof DAILY_LIMITS) => `nipta:${COUNTERS[kind]}:${todayInIndia()}`;

const repliesSchema = z.array(z.object({ result: z.union([z.number(), z.string(), z.null()]) }));

/** Asks the counter store, which holds only counts. Null when there is no clear answer, and that always means "limit reached". */
async function store(...commands: (string | number)[][]): Promise<(number | string | null)[] | null> {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  try {
    if (!url || !token) throw new Error("not set up");
    const response = await fetch(`${url.replace(/\/$/, "")}/multi-exec`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(commands),
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    const replies = repliesSchema.parse(await response.json());
    if (replies.length !== commands.length) throw new Error("wrong shape");
    return replies.map((reply) => reply.result);
  } catch (error) {
    // The kind of problem only. The full message could name the store.
    console.error("counter not reached:", (error as Error)?.name);
    return null;
  }
}

/** Counts one use before anything is paid for. False when today's limit is reached or the counter can't be reached. */
export async function takeOne(kind: keyof typeof DAILY_LIMITS): Promise<boolean> {
  const count = (await store(["INCR", today(kind)], ["EXPIRE", today(kind), KEEP_COUNT]))?.[0];
  return typeof count === "number" && count >= 1 && count <= DAILY_LIMITS[kind];
}

/** Whether another practice can start today, without using one up. */
export async function practicesLeft(): Promise<boolean> {
  const reply = await store(["GET", today("practices")]);
  return reply !== null && Number(reply[0] ?? 0) < DAILY_LIMITS.practices;
}

/** Allows one answer in a practice. Without an ID it starts a new practice, which counts for today. Null means no. */
export async function takeTurn(practice: string | null): Promise<string | null> {
  if (practice === null) {
    if (!(await takeOne("practices"))) return null;
    const id = randomUUID();
    const reply = await store(["SET", `nipta:practice:${id}`, TRIES_PER_PRACTICE - 1, "EX", KEEP_PRACTICE]);
    return reply?.[0] === "OK" ? id : null;
  }
  // An unknown or finished practice counts down from zero, so it is refused.
  const left = (await store(["DECR", `nipta:practice:${practice}`], ["EXPIRE", `nipta:practice:${practice}`, KEEP_PRACTICE]))?.[0];
  return typeof left === "number" && left >= 0 ? practice : null;
}
