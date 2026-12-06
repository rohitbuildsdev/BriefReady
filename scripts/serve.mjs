import http from "node:http";
import { createReadStream, existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
const root = fileURLToPath(new URL("../dist/", import.meta.url));
if (!existsSync(path.join(root, "index.html")))
  throw Error(
    "Run npm ci and npm run build first, or use the included dist folder.",
  );
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".wasm": "application/wasm",
  ".json": "application/json",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".py": "text/plain; charset=utf-8",
  ".zip": "application/zip",
};
const port = Number(process.env.PORT || 4173);
http
  .createServer(async (req, res) => {
    try {
      const address = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
      const file = path.resolve(
        root,
        "." + (address === "/" ? "/index.html" : address),
      );
      if (
        !file.startsWith(path.resolve(root) + path.sep) ||
        !(await stat(file)).isFile()
      )
        throw Error();
      res.writeHead(200, {
        "Content-Type": types[path.extname(file)] || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
      });
      createReadStream(file).pipe(res);
    } catch {
      res.writeHead(404);
      res.end("File unavailable.");
    }
  })
  .listen(port, "127.0.0.1", () =>
    console.log("BriefReady is ready at http://127.0.0.1:" + port),
  );
