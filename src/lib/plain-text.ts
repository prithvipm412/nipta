/** Document AI marks bold text with stars and returns tables as HTML. Both would break word-for-word checks. */
export function plainText(text: string): string {
  return text
    .replace(/\*\*(\S(?:.*?\S)?)\*\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    // Keep link addresses: the scam check needs to see them.
    .replace(/<((?:https?:\/\/|www\.)[^>\s]+)>/gi, "$1")
    .replace(/<a\s[^>]*href=["']?([^"'\s>]+)["']?[^>]*>([\s\S]*?)<\/a>/gi, "$2 $1")
    .replace(/<\/t[dh]>/gi, " ")
    .replace(/<br\s*\/?>|<\/(tr|p|li|h\d)>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
