import { defineConfig } from "vitest/config";

/**
 * Unit tests for the frontend's pure logic — the parts with real behaviour and no DOM:
 * the SSE frame reader, the reveal smoother, the auth schemas.
 *
 * Deliberately node-environment and component-free. React components here are verified in a
 * real browser (they depend on streaming, layout and the design system), and a jsdom render
 * would assert markup while proving nothing about either.
 */
export default defineConfig({
  resolve: {
    // Reads the `@/` alias straight from tsconfig, so tests import modules exactly the way the
    // application does. Native since Vite 7 — no plugin needed.
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
