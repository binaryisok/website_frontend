const config = {
  output: "standalone",
  experimental: { cpus: 2 },
  poweredByHeader: false,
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
