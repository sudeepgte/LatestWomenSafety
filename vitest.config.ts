import { loadEnvFile } from "node:process";
import { defineConfig } from "vitest/config";
import path from "node:path";

try {
  loadEnvFile();
} catch {
  // Unit tests that do not touch the database can run without .env.
}

export default defineConfig({
  test: { environment: "node", include: ["tests/unit/**/*.test.ts"] },
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
});
