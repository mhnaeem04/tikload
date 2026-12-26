/**
 * Zero-dependency local development server for TikLoad.
 * Serves static files AND executes netlify/functions/api.js on /api/*
 * so you can test the exact Netlify setup locally with `npm run dev`.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { handler } = require("../netlify/functions/api.js");

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PORT = Number(process.env.PORT || 8888);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg"
};

function readRawBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://" + (req.headers.host || "127.0.0.1"));

  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/.netlify/functions/api")) {
    const raw = await readRawBody(req);
    const isBinary = (req.headers["content-type"] || "").includes("video/") ||
      (req.headers["content-type"] || "").includes("octet-stream");
    const event = {
      httpMethod: req.method,
      path: url.pathname,
      headers: req.headers,
      queryStringParameters: Object.fromEntries(url.searchParams.entries()),
      isBase64Encoded: isBinary,
      body: isBinary ? raw.toString("base64") : raw.toString("utf8")
    };
    const out = await handler(event);
    const headers = Object.assign({}, out.headers || {});
    if (out.multiValueHeaders && out.multiValueHeaders["Set-Cookie"]) {
      res.setHeader("Set-Cookie", out.multiValueHeaders["Set-Cookie"]);
    }
    res.writeHead(out.statusCode || 200, headers);
    if (out.isBase64Encoded && out.body) {
      res.end(Buffer.from(out.body, "base64"));
    } else {
      res.end(out.body || "");
    }
    return;
  }

  let rel = url.pathname === "/" ? "/index.html" : url.pathname;
  const fullPath = path.resolve(ROOT, "." + rel);
  if (!fullPath.startsWith(ROOT) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
    return;
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(fullPath).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("TikLoad local Netlify server running at http://127.0.0.1:" + PORT);
});
