import { execSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";

const root = import.meta.dirname;

// Preload the subset fonts written by scripts/subset-fonts.mjs, so text does not reflow when they arrive
function preloadFonts(): Plugin {
  return {
    name: "preload-fonts",
    transformIndexHtml() {
      const dir = path.join(root, "public/fonts");
      if (!existsSync(dir)) return [];
      return readdirSync(dir)
        .filter((f) => f.endsWith(".woff2"))
        .map((f) => ({
          tag: "link",
          attrs: { rel: "preload", href: `/fonts/${f}`, as: "font", type: "font/woff2", crossorigin: "" },
          injectTo: "head" as const,
        }));
    },
  };
}

// The commit the site is built from, sent with a dispute as データの版 (README「異論と修正」)
function dataVersion(): string {
  if (process.env["GITHUB_SHA"]) return process.env["GITHUB_SHA"].slice(0, 7);
  try {
    return execSync("git rev-parse --short HEAD", { cwd: root }).toString().trim();
  } catch {
    return "dev";
  }
}

export default defineConfig({
  base: "/",
  define: { __DATA_VERSION__: JSON.stringify(dataVersion()) },
  plugins: [preloadFonts()],
  build: {
    target: "es2022",
    rollupOptions: {
      input: {
        root: path.join(root, "index.html"),
        ssbu: path.join(root, "ssbu/index.html"),
      },
    },
  },
});
