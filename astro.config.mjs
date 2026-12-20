import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

import mdx from "@astrojs/mdx";

// The running charts get a fixed file name so the RSS feed can load them (see src/pages/rss.xml.js)
const fixedRunChartsName = {
  name: "fixed-run-charts-name",
  hooks: {
    "astro:build:setup": ({ vite, target }) => {
      if (target !== "client") return;
      const output = vite.build.rollupOptions.output;
      const usual = output.chunkFileNames;
      output.chunkFileNames = (chunk) =>
        chunk.moduleIds.some((id) => id.endsWith("/src/charts/running/index.js"))
          ? "_astro/run-charts.js"
          : typeof usual === "function" ? usual(chunk) : usual;
    },
  },
};

// https://astro.build/config
export default defineConfig({
  site: "https://piyushmakwana.in/",
  base: "/",
  integrations: [sitemap(), mdx(), fixedRunChartsName],
  redirects: {
    '/posts': '/'
  },
  markdown: {
    shikiConfig: {
      theme: "material-theme-darker",
      langs: []
    }
  }
});