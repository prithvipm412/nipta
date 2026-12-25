import type { ReactNode } from "react";
import { isTranslated, type AppLanguage } from "@/lib/languages";

/** The English under a line that matters, such as the last date or a scam warning. Only in the machine-translated languages: English and Hindi are checked. */
export function InEnglish({
  language,
  above,
  className = "text-base font-normal text-muted",
  children,
}: {
  language: AppLanguage;
  /** The line it stands under. If that one is in English already, it isn't said twice. */
  above?: string;
  className?: string;
  children: ReactNode;
}) {
  return isTranslated(language) && above !== children ? (
    <span lang="en" className={`mt-1 block ${className}`}>
      {children}
    </span>
  ) : null;
}
