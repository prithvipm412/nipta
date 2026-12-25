import { createHmac } from "node:crypto";

/**
 * A code only this server can make. The salt is made of two secrets that no other company holds together, so neither Sarvam nor
 * the counter store can work out what a code was made from. The purpose keeps codes for different jobs apart.
 */
export const stamp = (purpose: string, text: string): string =>
  createHmac("sha256", `${process.env.SARVAM_API_KEY ?? ""}|${process.env.KV_REST_API_TOKEN ?? ""}`).update(`${purpose}|${text}`).digest("hex");
