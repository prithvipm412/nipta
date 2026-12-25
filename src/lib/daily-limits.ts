import { randomUUID } from "node:crypto";
import { z } from "zod";
import { todayInIndia } from "./dates";
import { stamp } from "./stamp";

/** How often a day the live site may use paid services (CLAUDE.md, section 6). After that it offers the sample letters, self-check or the phone's own voice. */
export const DAILY_LIMITS = { photos: 40, practices: 15, readAloud: 20 };
/** One visitor's share of those, so that nobody can use up everyone's day. */
export const VISITOR_LIMITS = { photos: 5, practices: 3, readAloud: 5 };
type Kind = keyof typeof DAILY_LIMITS;
/** The counters' names in the store. Giving one a new name starts it again from zero, for everyone. */
const COUNTERS = { photos: "photos", practices: "voice-practices", readAloud: "read-aloud" };
/** One practice has at most 6 questions. This leaves room for answers that weren't heard the first time. */
export const TRIES_PER_PRACTICE = 12;

const KEEP_COUNT = 2 * 24 * 60 * 60;
const KEEP_VISITOR = 24 * 60 * 60;
const KEEP_PRACTICE = 60 * 60;
const today = (kind: Kind) => `nipta:${COUNTERS[kind]}:${todayInIndia()}`;

/** The address without the part that one phone can change by itself: with the newer, longer addresses, only the first half counts. */
function network(address: string): string {
  if (!address.includes(":") || address.includes(".")) return address.replace(/^.*:/, "");
  const [start, end] = address.split("::").map((half) => half.split(":").filter(Boolean));
  const groups = end ? [...start, ...Array<string>(Math.max(0, 8 - start.length - end.length)).fill("0"), ...end] : start;
  return groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(":");
}

/**
 * Who is asking, as a salted hash of the internet address. The address itself is never stored or logged. The date is part of the hash,
 * so one day can't be matched with another. Vercel sets this header itself, so a visitor can't change it.
 */
export function visitorOf(request: Request): string {
  const address = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim().toLowerCase() || "unknown";
  return stamp("visitor", `${todayInIndia()}|${network(address)}`);
}
const share = (kind: Kind, visitor: string) => `nipta:visitor:${visitor}:${COUNTERS[kind]}`;

const repliesSchema = z.array(z.object({ result: z.union([z.number(), z.string(), z.null()]) }));

/** Asks the counter store, which holds only counts, some of them under a visitor's hash. Null when there is no clear answer, and that always means "limit reached". */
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

const within = (count: unknown, limit: number) => typeof count === "number" && count >= 1 && count <= limit;

/** Counts one use before anything is paid for. Anything but "ok" means no, also when the counter can't be reached. */
export async function takeOne(kind: Kind, visitor: string): Promise<"ok" | "visitor-limit" | "daily-limit"> {
  // Their own share comes first, so that someone who is past it no longer uses up everyone's. It is deleted 24 hours after the first use.
  const own = (await store(["SET", share(kind, visitor), 0, "EX", KEEP_VISITOR, "NX"], ["INCR", share(kind, visitor)]))?.[1];
  if (!within(own, VISITOR_LIMITS[kind])) return typeof own === "number" ? "visitor-limit" : "daily-limit";
  const everyone = (await store(["INCR", today(kind)], ["EXPIRE", today(kind), KEEP_COUNT]))?.[0];
  return within(everyone, DAILY_LIMITS[kind]) ? "ok" : "daily-limit";
}

/** Whether this visitor can start another practice today, without using one up. */
export async function practicesLeft(visitor: string): Promise<boolean> {
  const reply = await store(["GET", today("practices")], ["GET", share("practices", visitor)]);
  return reply !== null && Number(reply[0] ?? 0) < DAILY_LIMITS.practices && Number(reply[1] ?? 0) < VISITOR_LIMITS.practices;
}

/** Allows one answer in a practice. Without an ID it starts a new practice, which counts for today. Null means no. */
export async function takeTurn(practice: string | null, visitor: string): Promise<string | null> {
  if (practice === null) {
    if ((await takeOne("practices", visitor)) !== "ok") return null;
    const id = randomUUID();
    const reply = await store(["SET", `nipta:practice:${id}`, TRIES_PER_PRACTICE - 1, "EX", KEEP_PRACTICE]);
    return reply?.[0] === "OK" ? id : null;
  }
  // An unknown or finished practice counts down from zero, so it is refused.
  const left = (await store(["DECR", `nipta:practice:${practice}`], ["EXPIRE", `nipta:practice:${practice}`, KEEP_PRACTICE]))?.[0];
  return typeof left === "number" && left >= 0 ? practice : null;
}
