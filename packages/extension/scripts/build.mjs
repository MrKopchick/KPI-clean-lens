import { build } from 'vite';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateIcons } from './generate-icons.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const distDir = resolve(rootDir, 'dist');
const iconsDir = resolve(rootDir, 'icons');

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

// 0. Ensure valid PNG icons exist in icons/
generateIcons(iconsDir);

// 1. Self-contained IIFE content script for MV3
await build({
  root: rootDir,
  configFile: false,
  build: {
    outDir: distDir,
    emptyOutDir: false,
    minify: true,
    lib: {
      entry: resolve(rootDir, 'src/content/index.ts'),
      name: 'CleanLensContent',
      formats: ['iife'],
      fileName: () => 'content.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});

// 2. Self-contained IIFE service worker for MV3
await build({
  root: rootDir,
  configFile: false,
  build: {
    outDir: distDir,
    emptyOutDir: false,
    minify: true,
    lib: {
      entry: resolve(rootDir, 'src/background/serviceWorker.ts'),
      name: 'CleanLensBackground',
      formats: ['iife'],
      fileName: () => 'background.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});

// 3. Popup HTML + JS + CSS
await build({
  root: rootDir,
  base: './',
  configFile: false,
  build: {
    outDir: distDir,
    emptyOutDir: false,
    rollupOptions: {
      input: resolve(rootDir, 'popup.html'),
      output: {
        entryFileNames: 'popup.js',
        chunkFileNames: 'chunks/[name].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.names?.some((n) => n.endsWith('.css'))) {
            return 'popup.css';
          }
          return 'assets/[name][extname]';
        },
      },
    },
  },
});

// 4. Copy manifest.json and icons/
cpSync(resolve(rootDir, 'manifest.json'), resolve(distDir, 'manifest.json'));
if (existsSync(iconsDir)) {
  cpSync(iconsDir, resolve(distDir, 'icons'), { recursive: true });
}
