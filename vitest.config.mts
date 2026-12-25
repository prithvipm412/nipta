import path from "node:path";
import { defineConfig } from "vitest/config";

// The same "@/" shorthand the app uses, so tests can call the server routes.
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: { setupFiles: ["src/lib/no-network.ts"] },
});
