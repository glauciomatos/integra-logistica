import { defineConfig } from "vitest/config";
import path from "node:path";

// Testes de integração: rodam contra o banco de TESTE (DATABASE_URL_TEST), nunca o de desenvolvimento.
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["tests/integracao/**/*.test.ts"],
    environment: "node",
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
