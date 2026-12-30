// local-server.js — runs the Order API Lambda as a normal web server.
//
// On AWS, API Gateway receives the HTTP request, turns it into an "event"
// object and calls handler(event). This file does the same job locally,
// so index.js does not need any change.
//
// Used only by Docker / Kubernetes. Lambda never runs this file.
import http from "node:http";
import { handler } from "./index.js";

const PORT = Number(process.env.PORT) || 3000;

// Headers that let the browser call this API from another address (CORS)
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type",
};

// Turns "GET /orders/ord_123" into the routeKey API Gateway would send,
// for example "GET /orders/{orderId}", plus the path parameters.
function matchRoute(method, path) {
  const match = path.match(/^\/orders\/([^/]+)$/);
  if (method === "GET" && match) {
    return { routeKey: "GET /orders/{orderId}", pathParameters: { orderId: decodeURIComponent(match[1]) } };
  }
  return { routeKey: `${method} ${path}`, pathParameters: {} };
}

// Reads the whole request body as text
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  const url = new URL(req.url, "http://localhost");
  const path = url.pathname.replace(/\/+$/, "") || "/"; // drop a trailing slash

  // Browsers send OPTIONS first to ask "may I call you?" (CORS preflight)
  if (req.method === "OPTIONS") {
    res.writeHead(204, CORS);
    res.end();
    return;
  }

  try {
    const { routeKey, pathParameters } = matchRoute(req.method, path);
    const body = await readBody(req);

    // The same shape API Gateway (HTTP API, payload v2) gives the Lambda
    const event = {
      version: "2.0",
      routeKey,
      rawPath: path,
      rawQueryString: url.searchParams.toString(),
      headers: req.headers,
      pathParameters,
      body: body || null,
      isBase64Encoded: false,
      requestContext: { http: { method: req.method, path } },
    };

    const result = await handler(event);

    res.writeHead(result.statusCode || 200, { ...CORS, ...(result.headers || {}) });
    res.end(result.body || "");
    console.log(`${req.method} ${path} -> ${result.statusCode} (${Date.now() - started} ms)`);
  } catch (err) {
    console.error(`${req.method} ${path} -> 500`, err);
    res.writeHead(500, { ...CORS, "content-type": "application/json" });
    res.end(JSON.stringify({ message: "Internal error" }));
  }
});

server.listen(PORT, () => console.log(`Order API listening on http://localhost:${PORT}`));

// Kubernetes and Docker send SIGTERM to stop a container: close cleanly
process.on("SIGTERM", () => server.close(() => process.exit(0)));