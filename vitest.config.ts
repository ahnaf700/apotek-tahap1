import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    include: ["src/**/*.test.ts"],
    // Tes @integration butuh database; hanya jalan bila INTEGRATION=1.
    exclude: process.env.INTEGRATION ? [] : ["src/integration/**", "node_modules/**"],
  },
});
