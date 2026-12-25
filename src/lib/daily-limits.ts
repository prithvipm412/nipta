import { randomUUID } from "node:crypto";
import { z } from "zod";
import { todayInIndia } from "./dates";
import { stamp } from "./stamp";

/** How often a day the live site may use paid services (CLAUDE.md, section 6). After that it offers the sample letters, self-check or the phone's own voice. */
export const DAILY_LIMITS = { photos: 40, practices: 15, readAloud: 20 };
/** One phone's share of those, so that nobody can use up everyone's day. */
export const PHONE_LIMITS = { photos: 5, practices: 3, readAloud: 5 };
/** All phones on one internet address together, such as a home or office Wi-Fi. This stops someone who keeps changing the phone's ID. */
export const ADDRESS_LIMITS = { photos: 20, practices: 10, readAloud: 15 };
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

/** Who is asking, as two salted hashes. */
export type Visitor = { phone: string; address: string };

/**
 * The phone's random ID and its internet address are never stored or logged, only these hashes of them. The date is part of a hash, so one
 * day can't be matched with another. Vercel sets the address itself, so a visitor can't change it. They can change the ID, which is why
 * the address has a limit too. Requests without a proper ID share one phone's share for each address.
 */
export function visitorOf(request: Request): Visitor {
  const address = network(request.headers.get("x-forwarded-for")?.split(",").pop()?.trim().toLowerCase() || "unknown");
  const id = request.headers.get("x-nipta-phone") ?? "";
  const phone = /^[0-9a-f]{32}$/.test(id) ? id : `no ID, ${address}`;
  return { phone: stamp("phone", `${todayInIndia()}|${phone}`), address: stamp("address", `${todayInIndia()}|${address}`) };
}
export const NOBODY: Visitor = { phone: "unknown", address: "unknown" };
const share = (kind: Kind, who: keyof Visitor, visitor: Visitor) => `nipta:${who === "phone" ? "visitor" : "address"}:${visitor[who]}:${COUNTERS[kind]}`;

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

export type Use = {
  answer: "ok" | "phone-limit" | "address-limit" | "daily-limit";
  /** For a use that came to nothing. The phone always gets it back. The other two limit what is spent, so they only do when nothing was paid. */
  giveBack: (paid: boolean) => Promise<void>;
};

/** Counts one use before anything is paid for. Any answer but "ok" means no, also when the counter can't be reached. */
export async function takeOne(kind: Kind, visitor: Visitor): Promise<Use> {
  // The smallest share comes first, so that someone who is past it no longer uses up the others'.
  const limits = [
    { key: share(kind, "phone", visitor), limit: PHONE_LIMITS[kind], full: "phone-limit" },
    { key: share(kind, "address", visitor), limit: ADDRESS_LIMITS[kind], full: "address-limit" },
    { key: today(kind), limit: DAILY_LIMITS[kind], full: "daily-limit" },
  ] as const;
  const giveBack = async (paid: boolean) => {
    // The first command keeps a counter that has just been deleted from coming back for good.
    const keys = limits.slice(0, paid ? 1 : 3).map(({ key }) => key);
    await store(...keys.flatMap((key) => [["SET", key, 0, "EX", KEEP_VISITOR, "NX"], ["DECR", key]]));
  };
  for (const { key, limit, full } of limits) {
    // A visitor's counters are deleted 24 hours after the first use. Later uses don't make that longer.
    const reply = full === "daily-limit" ? (await store(["INCR", key], ["EXPIRE", key, KEEP_COUNT]))?.slice(0, 1) : (await store(["SET", key, 0, "EX", KEEP_VISITOR, "NX"], ["INCR", key]))?.slice(1);
    const count = reply?.[0];
    if (typeof count !== "number") return { answer: "daily-limit", giveBack };
    if (count > limit) return { answer: full, giveBack };
  }
  return { answer: "ok", giveBack };
}

/** Whether this visitor can start another practice today, without using one up. */
export async function practicesLeft(visitor: Visitor): Promise<boolean> {
  const reply = await store(["GET", share("practices", "phone", visitor)], ["GET", share("practices", "address", visitor)], ["GET", today("practices")]);
  const limits = [PHONE_LIMITS.practices, ADDRESS_LIMITS.practices, DAILY_LIMITS.practices];
  return reply !== null && limits.every((limit, i) => Number(reply[i] ?? 0) < limit);
}

/** Allows one answer in a practice. Without an ID it starts a new practice, which counts for today. Null means no. */
export async function takeTurn(practice: string | null, visitor: Visitor): Promise<string | null> {
  if (practice === null) {
    if ((await takeOne("practices", visitor)).answer !== "ok") return null;
    const id = randomUUID();
    const reply = await store(["SET", `nipta:practice:${id}`, TRIES_PER_PRACTICE - 1, "EX", KEEP_PRACTICE]);
    return reply?.[0] === "OK" ? id : null;
  }
  // An unknown or finished practice counts down from zero, so it is refused.
  const left = (await store(["DECR", `nipta:practice:${practice}`], ["EXPIRE", `nipta:practice:${practice}`, KEEP_PRACTICE]))?.[0];
  return typeof left === "number" && left >= 0 ? practice : null;
}
