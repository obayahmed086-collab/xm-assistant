import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// https://vite.dev/config/
export default defineConfig({
  // Relative base so the build also works inside an Android WebView (Capacitor / TWA) or from file://
  base: './',
  plugins: [react(), tailwindcss(), viteSingleFile()],
  server: { host: true },
})
