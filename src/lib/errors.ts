export type ProblemCode = "no-saved-answer" | "budget" | "daily-limit" | "phone-limit" | "address-limit" | "no-key" | "slow" | "sarvam" | "unreadable";

export class ReadProblem extends Error {
  constructor(
    readonly code: ProblemCode,
    detail = "",
    /** Sarvam turned the request away, so it wasn't charged. */
    readonly refused = false,
  ) {
    super(detail ? `${code}: ${detail}` : code);
  }
}
