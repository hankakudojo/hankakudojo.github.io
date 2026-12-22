import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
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

// X, Discord and LINE cache share images by URL: put the hash of og.png in it, so a new image is fetched again
function versionOgImage(): Plugin {
  return {
    name: "version-og-image",
    transformIndexHtml(html) {
      const hash = createHash("sha256").update(readFileSync(path.join(root, "public/og.png"))).digest("hex").slice(0, 8);
      return html.replace("/og.png\"", `/og.png?v=${hash}"`);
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
  plugins: [preloadFonts(), versionOgImage()],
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
