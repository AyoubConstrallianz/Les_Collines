// APERÇU LOCAL UNIQUEMENT : même application, mais avec le faux client Supabase (données d'exemple).
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

const faux = path.resolve(__dirname, 'supabase-faux.ts');

export default defineConfig({
  root: path.resolve(__dirname, '..'),
  base: '/xsport/',
  plugins: [
    react(),
    {
      name: 'faux-supabase',
      enforce: 'pre',
      async resolveId(source, importer) {
        if (!importer || !/supabase$/.test(source) || source.startsWith('@')) return null;
        const r = await this.resolve(source, importer, { skipSelf: true });
        return r && /[\\/]lib[\\/]supabase\.ts$/.test(r.id) ? faux : null;
      }
    }
  ],
  server: { port: 5199, strictPort: true }
});
