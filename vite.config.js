import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const isSingleFile = process.env.SINGLEFILE === '1';

export default defineConfig({
  assetsInclude: ['**/*.glb', '**/*.hdr'],
  plugins: isSingleFile ? [viteSingleFile()] : [],
  build: isSingleFile
    ? {
        target: 'esnext',
        assetsInlineLimit: 100000000,
        cssCodeSplit: false,
        outDir: 'dist',
      }
    : {
        target: 'es2022',
        assetsInlineLimit: 4096,
        cssCodeSplit: true,
        outDir: 'dist',
        chunkSizeWarningLimit: 700,
        rollupOptions: {
          output: {
            manualChunks(id) {
              const normalized = id.replace(/\\/g, '/');
              if (normalized.includes('node_modules/three/')) {
                return 'vendor-three';
              }
              return undefined;
            },
          },
        },
      },
});
