import { NextResponse, type NextRequest } from "next/server";
export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const socket = new URL(
    process.env.STUDY_SOCKET_ORIGIN ||
      process.env.STUDY_API_URL ||
      "http://127.0.0.1:3001",
  );
  socket.protocol = ["https:", "wss:"].includes(socket.protocol)
    ? "wss:"
    : "ws:";
  const dev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    "script-src 'nonce-" +
      nonce +
      "' 'strict-dynamic'" +
      (dev ? " 'unsafe-eval'" : ""),
    "style-src 'self' " + (dev ? "'unsafe-inline'" : "'nonce-" + nonce + "'"),
    "style-src-attr 'unsafe-inline'", // KaTeX positioning
    "connect-src 'self' " + socket.origin,
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}
export const config = { matcher: "/((?!_next/static/|_next/image/).*)" };
