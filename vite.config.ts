import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import thirdPartyNotices from "./scripts/third-party-notices.mjs";
const notices = thirdPartyNotices();
export default defineConfig({
  base: "/may-contain/",
  plugins: [react(), notices],
  worker: { plugins: () => [notices] },
  build: {
    outDir: "dist/site",
    rollupOptions: {
      output: {
        manualChunks: {
          dictionary: ["./src/lexicon/data.json"],
          react: ["react", "react-dom/client"],
        },
      },
    },
  },
});
