import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Root Netlify site already supplies NEXT_PUBLIC_SUPABASE_* for Voom_system.
  // Expose only the explicitly public Supabase prefix, not every NEXT_PUBLIC_* variable.
  envPrefix: ['VITE_', 'NEXT_PUBLIC_SUPABASE_'],
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    hmr: false,
  },
});
