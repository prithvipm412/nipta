"use client";

import { useEffect, useRef, useState } from "react";

/** Which screen the browser is on. Only this number goes into the phone's history, never anything from the letter. */
const position = () => Number((window.history.state as { screen?: number } | null)?.screen ?? 0);

/**
 * Makes the phone's own Back button move between screens instead of leaving the app.
 * The screens are kept in memory only, so they are gone after a reload and the app starts from the first one.
 */
export function useScreens<Screen>(first: Screen) {
  const [{ list, at }, setState] = useState<{ list: Screen[]; at: number }>({ list: [first], at: 0 });
  const returning = useRef(false);
  /** How many screens there are now. The state can be one tap behind, when a tap comes the moment a screen appears. */
  const count = useRef(1);

  useEffect(() => {
    window.history.scrollRestoration = "manual";
    const moved = () => {
      returning.current = false;
      setState((now) => ({ ...now, at: position() }));
    };
    window.addEventListener("popstate", moved);
    return () => window.removeEventListener("popstate", moved);
  }, []);

  // After a reload or a new letter the phone may still be on a screen that is gone, so return to the first one.
  useEffect(() => {
    const steps = position();
    if (steps < count.current || returning.current) return;
    returning.current = true;
    window.history.go(-steps);
  }, [list, at]);

  /** Changes screens that are already there, such as when a date on an earlier one was corrected later. */
  const update = (change: (screen: Screen) => Screen) => setState((now) => ({ ...now, list: now.list.map(change) }));

  return {
    screen: list[at] ?? first,
    at,
    /** The later screen to go forward to, if there is one. */
    next: list[at + 1] as Screen | undefined,
    open(next: Screen) {
      const to = position() + 1;
      count.current = to + 1;
      // Next.js keeps its own notes in history.state, so they are passed on.
      window.history.pushState({ ...window.history.state, screen: to }, "");
      setState((now) => ({ list: [...now.list.slice(0, to), next], at: to }));
    },
    /** Puts another screen in the place of this one. Does nothing if it's no longer there, such as when a newer photo was chosen. */
    swap: (from: Screen, to: Screen) => update((screen) => (screen === from ? to : screen)),
    update,
    back: () => window.history.back(),
    forward: () => window.history.forward(),
    /** Forgets everything after the first screen, so Back can't show the old letter again. */
    home() {
      count.current = 1;
      setState((now) => ({ ...now, list: [first] }));
    },
  };
}
