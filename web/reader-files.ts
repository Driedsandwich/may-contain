import { simd } from "wasm-feature-detect";
import workerFile from "tesseract.js/dist/worker.min.js?url";
import coreFile from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import coreSimdFile from "tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url";

/** The photo reader's own program files, served by this site. Language models are still downloaded. */
export async function readerFiles() {
  const here = (file: string) => new URL(file, document.baseURI).href;
  return {
    workerPath: here(workerFile),
    corePath: here((await simd()) ? coreSimdFile : coreFile),
    workerBlobURL: false,
  };
}
