/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  distDir: 'out',
  transpilePackages: ['@zorgo', '@zorgo/universal'],
};

module.exports = nextConfig;
