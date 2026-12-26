import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  root: "demo",
  base: "/ui/",
  plugins: [react(), tailwindcss()],
  resolve: {
    // Where the CLI puts the files in a project is not where they are kept here.
    alias: [
      { find: "@/components/ui/button", replacement: at("./demo/shadcn/button.tsx") },
      { find: "@/lib/utils", replacement: at("./demo/shadcn/utils.ts") },
      { find: /^@\/components\/ui\//, replacement: at("./registry/ui/") },
      { find: /^@\/components\//, replacement: at("./registry/blocks/") },
      { find: /^@\/lib\//, replacement: at("./registry/lib/") },
    ],
  },
  build: {
    outDir: at("./site"),
    emptyOutDir: true,
    assetsInlineLimit: 0,
  },
  test: {
    root: at("."),
    environment: "jsdom",
    include: ["tests/**/*.test.{ts,tsx}"],
  },
})
