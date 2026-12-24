// Yerelde bakmak için küçük sunucu: node testler/sunucu.mjs -> http://localhost:5610
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TUR = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
http.createServer((q, r) => {
  const yol = path.join(KOK, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/\/$/, "/index.html"));
  if (!yol.startsWith(KOK + path.sep) || yol.includes(path.sep + ".")) { r.writeHead(403).end(); return; }
  fs.readFile(yol, (h, d) => h ? r.writeHead(404).end("yok") : r.writeHead(200, { "Content-Type": TUR[path.extname(yol)] || "application/octet-stream", "Cache-Control": "no-store" }).end(d));
}).listen(5610, "127.0.0.1", () => console.log("http://localhost:5610"));
