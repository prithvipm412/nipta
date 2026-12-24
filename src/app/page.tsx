import { LetterFlow } from "./letter-flow";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-8">
      <h1 className="mb-5 text-3xl font-bold text-brand">Nipta</h1>
      <LetterFlow />
      <p className="mt-auto pt-10 text-sm text-muted">
        Nipta explains letters. It is not legal or financial advice. The bank&apos;s own letter and branch have the final word.
      </p>
    </main>
  );
}
