import tailwindcss from "@tailwindcss/vite"
import path from "node:path"
export default { plugins: [tailwindcss()], resolve: { alias: { "@": path.resolve("src") } }, esbuild: { jsx: "automatic" }, oxc: { jsx: { runtime: "automatic" } } }
