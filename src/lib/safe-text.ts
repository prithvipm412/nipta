import { normalise } from "./dates";

/**
 * The AI never writes a fact. It writes sentences with placeholders like {deadline}, and code fills those in.
 * Every sentence must match an approved shape from start to end, so an extra document, fee, date or threat
 * has nowhere to go, whatever words it uses.
 */
export type Shapes = {
  /** Whole sentences, in lower case, without the full stop. */
  sentences: RegExp[];
  /** Placeholders that must appear, once each. */
  required: string[];
  /** Placeholders that may appear once. */
  optional?: string[];
};

/** Returns why the text can't be used, or null when every sentence is approved. */
export function findUnapproved(text: string, { sentences, required, optional = [] }: Shapes): string | null {
  const used = [...text.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]);
  for (const name of required) if (!used.includes(name)) return `It must use {${name}} once.`;
  for (const name of used) {
    if (![...required, ...optional].includes(name)) return `It must not use {${name}}.`;
    if (used.filter((n) => n === name).length > 1) return `It must use {${name}} only once.`;
  }
  const written = text.split(/[.!?।\n]+/).map((s) => normalise(s)).filter(Boolean);
  const bad = written.find((s) => !sentences.some((shape) => shape.test(s)));
  return bad === undefined ? null : `This sentence is not an approved one: "${bad}"`;
}

/** Puts the confirmed facts in. One pass, so a fact that happens to contain braces is left as it is. */
export function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{([^{}]*)\}/g, (whole, name: string) => values[name] ?? whole);
}

/** Makes a shape from a readable pattern: [optional], (one|of|these), and {placeholder}. */
export function shape(pattern: string): RegExp {
  const source = normalise(pattern)
    .replace(/[{}]/g, "\\$&")
    .replace(/\(/g, "(?:")
    .replace(/\[([^\]]*)\] ?/g, "(?:(?:$1) )?");
  return new RegExp(`^${source}$`);
}
