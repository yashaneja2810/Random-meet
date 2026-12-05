import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const packageDirectory = fileURLToPath(
  new URL('../node_modules/@mediapipe/selfie_segmentation/', import.meta.url)
);
const outputDirectory = fileURLToPath(new URL('../public/mediapipe/', import.meta.url));
const assetPattern = /\.(js|wasm|data|tflite|binarypb)$/;
const packageFiles = await readdir(packageDirectory);
const assetFiles = packageFiles.filter((file) => assetPattern.test(file));

if (assetFiles.length === 0) {
  throw new Error('MediaPipe segmentation assets were not found. Install client dependencies and retry.');
}

await mkdir(outputDirectory, { recursive: true });
await Promise.all(assetFiles.map((file) => (
  copyFile(path.join(packageDirectory, file), path.join(outputDirectory, file))
)));

console.log(`Copied ${assetFiles.length} MediaPipe assets into the frontend build.`);
