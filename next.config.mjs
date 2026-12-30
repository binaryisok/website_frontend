const config = {
  output: "standalone",
  experimental: { cpus: 2 },
  poweredByHeader: false,
  // F17: browsers still ask for /favicon.ico when the icon link is missing
  // for a moment, for example after a server action redirect.
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/icon.svg" }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: Object.entries({
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "strict-origin-when-cross-origin",
          "Strict-Transport-Security": "max-age=31536000",
          "Permissions-Policy": "camera=(), geolocation=(), microphone=(self)",
        }).map(([key, value]) => ({ key, value })),
      },
    ];
  },
};
export default config;
