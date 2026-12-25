const NAME = "nipta-phone";
let forNow: string | null = null;

/** A random ID that tells this phone apart from others on the same Wi-Fi. It says nothing about the person, and is only used to count the daily share. */
function phoneId(): string {
  try {
    const known = localStorage.getItem(NAME);
    if (known) return known;
  } catch {
    // Some browsers don't allow storage. The ID then lasts until the page closes.
  }
  forNow ??= Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
  try {
    localStorage.setItem(NAME, forNow);
  } catch {}
  return forNow;
}

/** Sent with every request that may be counted. */
export const phoneHeader = () => ({ "x-nipta-phone": phoneId() });
