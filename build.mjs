// Minimal build step for the existing Vercel project settings
// (install: `npm install`, build: `npm run build`, output: `dist/`).
// This site is plain static HTML, so the build just copies the
// entry page — Firebase snippet and all — into dist/.
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("dist", { recursive: true });
copyFileSync("index.html", "dist/index.html");
console.log("Copied index.html -> dist/index.html");
