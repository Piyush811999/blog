import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

import mdx from "@astrojs/mdx";

// Wraps each table in a post in <div class="table-wrap">, so wide tables can scroll inside it (see global.css)
const wrapTables = () => (tree) => {
  const walk = (node) => {
    if (!node.children) return;
    node.children = node.children.map((child) => {
      walk(child);
      return child.type === "element" && child.tagName === "table"
        ? { type: "element", tagName: "div", properties: { className: ["table-wrap"] }, children: [child] }
        : child;
    });
  };
  walk(tree);
};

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
    rehypePlugins: [wrapTables],
    shikiConfig: {
      theme: "material-theme-darker",
      langs: []
    }
  }
});