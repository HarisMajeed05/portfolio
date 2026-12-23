import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { UPDATED } from "./src/updated.mjs";

const home = "https://harismajeed05.github.io/portfolio/";

// the site lives at harismajeed05.github.io/portfolio/, so the base path matters
export default defineConfig({
  site: "https://harismajeed05.github.io",
  base: "/portfolio",
  trailingSlash: "always",
  integrations: [
    // every page tells Google when it changed and which picture belongs to it
    sitemap({
      serialize(p) {
        const slug = p.url.match(/\/work\/([^/]+)\/$/)?.[1];
        const img = slug ? [{ url: `${home}og/${slug}.jpg` }] : [{ url: `${home}haris.jpg`, title: "Haris Majeed Raja" }, { url: `${home}og.jpg` }];
        return { ...p, lastmod: UPDATED, img };
      },
    }),
  ],
  build: { inlineStylesheets: "auto" },
  // the 3D library gets a file of its own, so the text of a page never waits for it
  vite: { build: { rollupOptions: { output: { manualChunks: (id) => (id.includes("preload-helper") ? "load" : /node_modules[\\/]three[\\/]/.test(id) ? "three" : undefined) } } } },
});
