import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    lib: {
      entry: './src/widget-entry.jsx',
      name: 'VoxoraWidget',
      fileName: () => 'build.min.js',
      formats: ['iife'] // IIFE format keeps it safe from stepping on other global scripts
    },
    rollupOptions: {
      output: {
        assetFileNames: (chunkInfo) => {
          if (chunkInfo.name && chunkInfo.name.endsWith('.css')) {
            return 'build.style.css';
          }
          return '[name].[ext]';
        }
      }
    },
    outDir: 'dist-widget'
  }
});