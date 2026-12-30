import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';

const APP_BUILD_VERSION = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);

const emitVersionJsonPlugin = () => ({
  name: 'emit-version-json',
  closeBundle() {
    const outDir = path.resolve(process.cwd(), 'dist');
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(
      path.join(outDir, 'version.json'),
      JSON.stringify({ v: APP_BUILD_VERSION })
    );
  }
});

export default defineConfig({
  plugins: [react(), emitVersionJsonPlugin()],
  define: {
    __APP_BUILD_VERSION__: JSON.stringify(APP_BUILD_VERSION)
  },
  server: {
    port: 3000,
    open: false
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    // 主 bundle 含 1,289+ 題課本題庫，約 2MB；提高門檻避免 Vite 警告寫入 stderr
    // 導致 PowerShell 誤判 build 失敗、跳過 smoke test。
    chunkSizeWarningLimit: 3000,
    rollupOptions: {
      // Standalone races load their graphics and audio independently of the lobby.
      input: ['index.html', 'skyline/index.html', 'solar/index.html', 'flight/index.html'],
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('three')) {
              return 'vendor-three';
            }
            if (id.includes('@supabase')) {
              return 'vendor-supabase';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            if (id.includes('canvas-confetti')) {
              return 'vendor-confetti';
            }
            if (id.includes('react') || id.includes('react-dom') || id.includes('scheduler')) {
              return 'vendor-react';
            }
            return 'vendor-libs';
          }
        }
      }
    }
  }
});
