const nextConfig = {
  async rewrites() {
    return [
      { source: "/", destination: "/index.html" },
      { source: "/:path*", destination: "/:path*/index.html" },
    ]
  }
}

module.exports = nextConfig