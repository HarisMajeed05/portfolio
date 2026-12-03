import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// the site lives at harismajeed05.github.io/portfolio/, so the base path matters
export default defineConfig({
  site: "https://harismajeed05.github.io",
  base: "/portfolio",
  trailingSlash: "always",
  integrations: [sitemap()],
  build: { inlineStylesheets: "auto" },
});
