import { mkdir, copyFile } from "node:fs/promises";
await mkdir("dist/site/eval", { recursive: true });
await copyFile("eval/RESULTS.md", "dist/site/eval/RESULTS.md");
await copyFile("DATA_LICENSE.md", "dist/site/DATA_LICENSE.md");
await copyFile("LICENSE", "dist/site/LICENSE");
await copyFile(
  "node_modules/tesseract.js/dist/worker.min.js.LICENSE.txt",
  "dist/site/TESSERACT_WORKER_LICENSE.txt",
);
