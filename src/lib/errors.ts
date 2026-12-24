export type ProblemCode = "no-saved-answer" | "budget" | "no-key" | "slow" | "sarvam" | "unreadable";

export class ReadProblem extends Error {
  constructor(
    readonly code: ProblemCode,
    detail = "",
  ) {
    super(detail ? `${code}: ${detail}` : code);
  }
}
