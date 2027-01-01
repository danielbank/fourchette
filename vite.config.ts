import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const serverPort = Number(process.env.PORT ?? 3000);

export default defineConfig({
  root: 'src/client',
  plugins: [react()],
  build: { outDir: '../../dist/client', emptyOutDir: true },
  server: {
    // Other devices on the network join through the dev server too.
    host: true,
    proxy: { '/socket.io': { target: `http://localhost:${serverPort}`, ws: true } },
  },
});
