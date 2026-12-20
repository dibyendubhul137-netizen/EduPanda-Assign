import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { edupandaDemoBridgePlugin } from './shared/devBridgePlugin.ts'

const sharedDbFile = path.resolve(process.cwd(), 'shared/.local-demo-db.json')

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), edupandaDemoBridgePlugin(sharedDbFile)],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
})
