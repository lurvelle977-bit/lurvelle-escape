// Copies MapLibre's web worker into public/, so the map can load it by URL.
// Next's bundler moves the library into a chunk, which breaks the path the library builds for its own worker file;
// the map code points at this copy with setWorkerUrl("/maplibre-gl-worker.mjs").
// Runs after every `npm install` (see "postinstall" in package.json), so the copy always matches the installed version.
import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs");
const target = path.join(root, "public", "maplibre-gl-worker.mjs");

try {
  await mkdir(path.dirname(target), { recursive: true });
  await copyFile(source, target);
  console.log("Copied the MapLibre worker to public/maplibre-gl-worker.mjs");
} catch (error) {
  // A missing package must not break installing other things (for example a production install without it)
  console.warn(`Could not copy the MapLibre worker: ${error.message}`);
}
