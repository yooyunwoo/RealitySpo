import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
      // server-only는 Next.js 밖(테스트)에서는 빈 모듈로 바꾼다.
      "server-only": fileURLToPath(new URL("./tests/support/server-only.ts", import.meta.url)),
    },
  },
  test: {
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", ".next/**"],
    // 테스트는 실제 Turso가 아니라 테스트 파일마다 새로 만드는 메모리 DB를 쓴다.
    env: { TURSO_DATABASE_URL: ":memory:", TURSO_AUTH_TOKEN: "" },
  },
});
