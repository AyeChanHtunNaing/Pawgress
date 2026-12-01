import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["logo.png", "logo-192.png", "icon.svg"],
      manifest: {
        name: "Pawgress — AWS SAA-C03 Practice Game",
        short_name: "Pawgress",
        description: "Duolingo-style gamified AWS SAA-C03 practice & bilingual study drill",
        theme_color: "#58cc02",
        background_color: "#ffffff",
        display: "standalone",
        icons: [
          {
            src: "/logo-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any maskable"
          },
          {
            src: "/logo.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable"
          }
        ]
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,svg,json}"],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/.*\.(jpg|png|jpeg|webp)$/i,
            handler: "CacheFirst",
            options: {
              cacheName: "saa-assets-cache",
              expiration: {
                maxEntries: 700,
                maxAgeSeconds: 60 * 60 * 24 * 90
              }
            }
          }
        ]
      }
    })
  ]
});
