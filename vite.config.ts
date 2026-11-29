import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string
}

export default defineConfig({
  base: './',
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  server: {
    port: 5173,
    strictPort: true,
    host: '127.0.0.1',
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // 字体不要内联成 data URL：KaTeX 的 woff2 在 Chromium 里会报字体加载错误，
    // 直接输出独立字体文件更稳，也便于缓存。
    assetsInlineLimit: (filePath: string) =>
      /\.(woff2?|ttf|otf|wasm)$/i.test(filePath) ? 0 : 4096,
  },
})
