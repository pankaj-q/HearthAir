import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@shared": path.resolve(__dirname, "./shared"),
    },
  },
  ssr: {
    external: ["node:sqlite"],
  },
  test: {
    environment: "node",
    server: {
      deps: {
        external: [/^node:/],
      },
    },
  },
});
