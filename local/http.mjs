// SPDX-License-Identifier: Apache-2.0
import http from "node:http";
export const headers = (type = "application/json; charset=utf-8") => ({
  "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'",
});
export function json(res, status, value) { res.writeHead(status, headers()); res.end(JSON.stringify(value)); }
export async function readBody(req, max = 65536) {
  if ((req.headers["content-type"] || "").split(";")[0] !== "application/json")
    throw Object.assign(new Error("unsupported_content_type"), { status: 415 });
  const parts = []; let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > max) throw Object.assign(new Error("request_too_large"), { status: 413 });
    parts.push(part);
  }
  try { return JSON.parse(Buffer.concat(parts).toString()); }
  catch { throw Object.assign(new Error("invalid_json"), { status: 400 }); }
}
export function serve(handler, port, host = "0.0.0.0") {
  const server = http.createServer(async (req, res) => {
    try { await handler(req, res, new URL(req.url, "http://local.robostew").pathname); }
    catch (error) {
      if (!res.headersSent) json(res, [400,401,403,404,413,415,429].includes(error.status) ? error.status : 503,
        { error: ({400:"invalid_request",401:"unauthorized",403:"forbidden",404:"not_found",
          413:"request_too_large",415:"unsupported_content_type",429:"rate_limited"})[error.status] || "service_unavailable" });
      else res.end();
    }
  });
  server.requestTimeout = 5000; server.headersTimeout = 5000; server.keepAliveTimeout = 3000;
  server.listen(port, host);
  return server;
}
