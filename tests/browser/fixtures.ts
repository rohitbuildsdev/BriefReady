// In isolated CI, supply the production files directly to Chromium's network layer.
// The actual React bundle, dedicated worker, Python runtime and engine execute in full.
import { test as base, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
const types: Record<string, string> = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".zip": "application/zip",
  ".py": "text/plain",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
};
export const test = base.extend({
  context: async ({ context }, use) => {
    if (process.env.BRIEFREADY_TEST_STATIC === "1") {
      const root = resolve("dist");
      await context.route("http://127.0.0.1:4173/**", async (route) => {
        const pathname = decodeURIComponent(
          new URL(route.request().url()).pathname,
        );
        const path = resolve(
          root,
          "." + (pathname === "/" ? "/index.html" : pathname),
        );
        if (!path.startsWith(root + sep)) {
          await route.abort();
          return;
        }
        try {
          await route.fulfill({
            status: 200,
            contentType: types[extname(path)],
            body: await readFile(path),
          });
        } catch {
          await route.fulfill({ status: 404, body: "File unavailable." });
        }
      });
    }
    await use(context);
  },
});
export { expect };
