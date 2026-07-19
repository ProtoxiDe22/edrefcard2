import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

export default defineConfig({
  root: 'www',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: path.resolve('www/index.html'),
        device: path.resolve('www/device.html'),
        devices: path.resolve('www/devices/index.html'),
      },
    },
  },
  plugins: [
    {
      name: 'copy-static-assets',
      closeBundle() {
        const outDir = path.resolve('dist');
        for (const dir of ['res', 'fonts']) {
          const src = path.resolve('www', dir);
          const dest = path.join(outDir, dir);
          if (fs.existsSync(src)) {
            fs.rmSync(dest, { recursive: true, force: true });
            fs.cpSync(src, dest, { recursive: true, force: true });
          }
        }
      }
    }
  ]
});
