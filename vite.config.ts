import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Igual que recalia-admin: VITE_API_URL apunta directo al backend de Recallyah
// (incluyendo /api). En dev el backend acepta CORS desde cualquier localhost.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5191,
    strictPort: true,
    host: true,
    // Para abrir desde un celular en la misma red: el navegador pide /api al
    // dev server y este lo reenvía al backend (sin CORS ni IP fija).
    proxy: { '/api': 'http://localhost:8787' },
  },
})
