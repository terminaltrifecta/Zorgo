/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  distDir: 'out',
  transpilePackages: ['@zorgo', '@zorgo/universal'],
  typescript: {
    ignoreBuildErrors: true,
  },
};

module.exports = nextConfig;
