import { existsSync, readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// The demo build is one self-contained HTML file, so it can be opened or shared without hosting.
const LOCAL_LIST = 'companies.local.txt'

export default defineConfig(({ mode }) => ({
  define: {
    __LOCAL_COMPANIES__: JSON.stringify(mode === 'demo' && existsSync(LOCAL_LIST) ? readFileSync(LOCAL_LIST, 'utf8') : ''),
  },
  plugins: [react(), ...(mode === 'demo' ? [viteSingleFile()] : [])],
}))
