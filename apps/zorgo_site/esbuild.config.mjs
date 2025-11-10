import { build } from 'esbuild';
import { aliasPath } from 'esbuild-plugin-alias-path';

build({
  entryPoints: ['./src/main.ts'],
  bundle: true,
  outfile: './dist/main.js',
  plugins: [
    aliasPath({
      alias: {
        '@foo': './src/alias/foo.ts'
      }
    }),
  ]
});
