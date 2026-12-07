import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { readFileSync } from "node:fs";

// Ships the free OCR engine (tesseract.js + English data) inside the app, so scanning never depends on an outside server.
const OCR_FILES: [string, string][] = [
  ["node_modules/tesseract.js/dist/worker.min.js", "ocr/worker.min.js"],
  ["node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js", "ocr/tesseract-core-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "ocr/tesseract-core-simd-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js", "ocr/tesseract-core-relaxedsimd-lstm.wasm.js"],
  ["node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "ocr/eng.traineddata.gz"],
];
const ocrAssets = () => ({
  name: "nova-ocr-assets",
  generateBundle(this: { emitFile: (f: { type: "asset"; fileName: string; source: Uint8Array }) => void }) { for (const [from, to] of OCR_FILES) this.emitFile({ type: "asset", fileName: to, source: readFileSync(new URL(`./${from}`, import.meta.url)) }); },
});

const fake = process.env.VITE_FAKE_FIREBASE === "true";
export default defineConfig({
  resolve: fake ? { alias: { "firebase/auth": new URL("./tests/fakes/auth.ts", import.meta.url).pathname, "firebase/firestore": new URL("./tests/fakes/firestore.ts", import.meta.url).pathname } } : {},
  plugins: [
    react(), tailwindcss(), ocrAssets(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg"],
      manifest: {
        name: "NOVA AI – Personal AI Learning Platform", short_name: "NOVA AI",
        description: "Your personal AI tutor and examination command centre.",
        theme_color: "#050a14", background_color: "#050a14", display: "standalone", start_url: "/", scope: "/",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: { navigateFallback: "/index.html", globPatterns: ["**/*.{js,mjs,css,html,svg,png,woff2}"], globIgnores: ["ocr/**"], maximumFileSizeToCacheInBytes: 6 * 1024 * 1024 },
    }),
  ],
});
