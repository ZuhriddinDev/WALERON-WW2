import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

const GLB_DIRS = [
  'kema',
  'personaj',
  'qurollar',
  'samalyot',
  'xarita uchun',
  'zirhli texnika',
];

function copyGlbFoldersPlugin() {
  return {
    name: 'copy-glb-folders',
    closeBundle() {
      const rootDir = process.cwd();
      const outDir = path.resolve(rootDir, 'dist');
      for (const folder of GLB_DIRS) {
        const src = path.resolve(rootDir, folder);
        const dest = path.resolve(outDir, folder);
        if (fs.existsSync(src)) {
          fs.cpSync(src, dest, { recursive: true, force: true, filter: file => !fs.existsSync(path.join(rootDir, "public/models/front", path.basename(file))) });
        }
      }
    },
  };
}

export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    cors: true,
    fs: {
      strict: false,
    },
  },
  build: {
    chunkSizeWarningLimit: 1200,
  },
  assetsInclude: ['**/*.glb', '**/*.gltf', '**/*.wasm'],
  plugins: [copyGlbFoldersPlugin()],
});
