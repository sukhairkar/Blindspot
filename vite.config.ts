import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { localEnginePlugin } from "./server/localEnginePlugin.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss(), localEnginePlugin(__dirname)],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("openings.json")) return "openings";
          if (id.includes("framer-motion")) return "motion";
          if (id.includes("@tanstack/")) return "tanstack";
          if (id.includes("react-chessboard") || id.includes("chess.js")) return "chess";
          if (id.includes("lucide-react")) return "icons";
        },
      },
    },
  },
});
