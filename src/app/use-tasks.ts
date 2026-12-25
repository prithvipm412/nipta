"use client";

import { useEffect, useRef, useState } from "react";
import { withoutOldAnswer, type Task } from "@/lib/tasks";
import { deleteTask, readTasks, writeTask } from "./task-store";

/** The task list. If this browser can't save, the list still works until the page closes, and `kept` says so. */
export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [kept, setKept] = useState(true);
  const changes = useRef(0);
  const unsaved = useRef(false);

  useEffect(() => {
    const load = () => {
      if (unsaved.current) return;
      const before = changes.current;
      readTasks().then(
        (saved) => before === changes.current && setTasks(saved),
        () => {},
      );
    };
    load();
    // The list may have been changed in another tab meanwhile.
    const shown = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", shown);
    return () => document.removeEventListener("visibilitychange", shown);
  }, []);

  function change(next: (now: Task[]) => Task[], store: Promise<unknown>) {
    changes.current++;
    setTasks(next);
    const done = (ok: boolean) => {
      unsaved.current = !ok;
      setKept(ok);
    };
    store.then(
      () => done(true),
      () => done(false),
    );
  }

  return {
    tasks,
    kept,
    save(changed: Task) {
      const task = withoutOldAnswer(changed);
      change((now) => [...now.filter(({ id }) => id !== task.id), task], writeTask(task));
    },
    remove: (id: string) => change((now) => now.filter((task) => task.id !== id), deleteTask(id)),
  };
}
