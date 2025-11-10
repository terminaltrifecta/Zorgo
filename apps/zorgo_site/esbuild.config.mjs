/**
 * esbuild configuration for Cloudflare Workers
 * This prevents opennextjs-cloudflare from passing unsupported "alias" options to esbuild
 */

export default {
  // Don't use esbuild's unsupported alias option
  // TypeScript/Next.js path resolution will handle the @ -> ./ mapping
};
