import { copyFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const packageJsonPath = fileURLToPath(import.meta.resolve("maplibre-gl/package.json"));
const workerPath = join(dirname(packageJsonPath), "dist", "maplibre-gl-worker.mjs");
const publicWorkerPath = new URL("../public/maplibre-gl-worker.mjs", import.meta.url);

await copyFile(workerPath, fileURLToPath(publicWorkerPath));
