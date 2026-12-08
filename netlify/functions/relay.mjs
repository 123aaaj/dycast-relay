// Netlify relay for 十九直播 auth + keys
// No secrets here. Only forwards to Cloudflare Pages/Worker.
// Direct call: https://<your-site>.netlify.app/.netlify/functions/relay?path=/api/auth/send-code
// Direct path: https://<your-site>.netlify.app/api/auth/send-code
// (the function handles /api/* itself via config.path; no redirect needed)

const TARGET = "https://dycast-website.pages.dev";

// /appPush and /appHeart have no such route on Pages;
// the Worker route is /api/appPush and /api/appHeart.
const PATH_ALIASES = {
  "/appPush": "/api/appPush",
  "/appHeart": "/api/appHeart",
};

export default async (req) => {
  const url = new URL(req.url);
  // Prefer the request pathname when the function handles the path directly
  // (e.g. /api/auth/send-code). Fall back to ?path= for direct function calls.
  let path = url.pathname;
  if (path === "/.netlify/functions/relay" || path === "/") {
    path = url.searchParams.get("path") || "/";
  }
  if (PATH_ALIASES[path]) {
    path = PATH_ALIASES[path];
  }
  // Keep other query params
  const qs = new URLSearchParams(url.searchParams);
  qs.delete("path");
  const qsStr = qs.toString();
  const targetUrl = TARGET + path + (qsStr ? "?" + qsStr : "");

  // Forward method, headers (except host), body
  const headers = new Headers(req.headers);
  headers.delete("host");
  headers.delete("content-length");

  let body = undefined;
  if (req.method !== "GET" && req.method !== "HEAD") {
    body = await req.arrayBuffer();
  }

  const res = await fetch(targetUrl, {
    method: req.method,
    headers,
    body,
    redirect: "follow",
  });

  const resHeaders = new Headers(res.headers);
  // Remove hop-by-hop
  resHeaders.delete("content-encoding");
  resHeaders.delete("content-length");

  const buf = await res.arrayBuffer();
  return new Response(buf, {
    status: res.status,
    headers: resHeaders,
  });
};

export const config = {
  path: ["/.netlify/functions/relay", "/api/*", "/appPush", "/appHeart"],
};
