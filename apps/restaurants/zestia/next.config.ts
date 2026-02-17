/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      // home
      { source: "/", destination: "/index.html" },

      // /about -> /about/index.html
      { source: "/:path*/", destination: "/:path*/index.html" },

      // /about (no trailing slash) -> /about/index.html
      { source: "/:path*", destination: "/:path*/index.html" },
    ];
  },
};

module.exports = nextConfig;