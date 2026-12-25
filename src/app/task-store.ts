import { taskSchema, type Task } from "@/lib/tasks";

/** The task list is kept only here, in the phone's own browser storage. Nothing in this file talks to a server. */
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("nipta", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("tasks", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (tasks: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction("tasks", mode);
      const request = work(transaction.objectStore("tasks"));
      // Only now is it really on the phone.
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export async function readTasks(): Promise<Task[]> {
  const saved = await run<unknown[]>("readonly", (tasks) => tasks.getAll());
  return saved.flatMap((task) => taskSchema.safeParse(task).data ?? []);
}
/** The schema drops anything that doesn't belong in a task, so nothing else can be saved by mistake. */
export const writeTask = (task: Task) => run("readwrite", (tasks) => tasks.put(taskSchema.parse(task)));
export const deleteTask = (id: string) => run("readwrite", (tasks) => tasks.delete(id));
