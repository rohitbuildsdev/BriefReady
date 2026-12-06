import { mkdir, copyFile } from "node:fs/promises";
const target = new URL("../public/runtime/", import.meta.url);
await mkdir(target, { recursive: true });
for (const asset of [
  "pyodide.js",
  "pyodide.asm.js",
  "pyodide.asm.wasm",
  "pyodide-lock.json",
  "python_stdlib.zip",
]) {
  await copyFile(
    new URL("../node_modules/pyodide/" + asset, import.meta.url),
    new URL(asset, target),
  );
}
await copyFile(
  new URL("../engine/core.py", import.meta.url),
  new URL("core.py", target),
);
