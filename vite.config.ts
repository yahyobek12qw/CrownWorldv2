import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Baza manzilining o'zi emas, faqat bor-yo'qligi yoziladi
  define: { __HISOB__: JSON.stringify(!!process.env.DATABASE_URL) },
  worker: { format: 'es' },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
