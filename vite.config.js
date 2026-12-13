import {normandy} from './normandy-build.js';
import {gzipSync} from 'node:zlib';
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
      const fleetSources = new Set(JSON.parse(fs.readFileSync('src/fleetSources.json','utf8')));
      const outDir = path.resolve(rootDir, 'dist');
      for (const folder of GLB_DIRS) {
        const src = path.resolve(rootDir, folder);
        const dest = path.resolve(outDir, folder);
        if (fs.existsSync(src)) {
          fs.cpSync(src, dest, { recursive: true, force: true, filter: file => !fleetSources.has(path.relative(rootDir,file).split(path.sep).join("/")) && !fs.existsSync(path.join(rootDir, "public/models/front", path.basename(file))) });
        }
      }
    },
  };
}

const rooms={name:'local-rooms',
  async configureServer(vite){
    const {spawn}=await import('node:child_process');
    const child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'18181'},stdio:'inherit',windowsHide:true});
    vite.httpServer?.once('close',()=>child.kill());
    process.once('exit',()=>child.kill());
  }
};
rooms.configurePreviewServer=rooms.configureServer;
const packs={};
for(const name of ['frontlife','interact','atmosphere']){
  const file='/models/life/'+name+'.glb';
  packs[file]=gzipSync(fs.readFileSync('public'+file)).toString('base64');
}
export default defineConfig({
  define:{__STARTER_PACKS__:JSON.stringify(packs)},
  server: {
    host: '127.0.0.1',
    port: 5173,
    cors: true,
    proxy:{'/room':{target:'http://127.0.0.1:18181',ws:true}},
    fs: {
      strict: false,
    },
  },
  build: {
    chunkSizeWarningLimit: 1650,
  },
  assetsInclude: ['**/*.glb', '**/*.gltf', '**/*.wasm'],
  plugins: [rooms,copyGlbFoldersPlugin(),normandy()],
});
