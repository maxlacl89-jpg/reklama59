import { mergeConfig, defineConfig } from 'vite'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import base from './vite.config'

const envPath = resolve(__dirname, '../.r59-local/env')
const port = existsSync(envPath)
  ? readFileSync(envPath, 'utf8').match(/^R59_PORT=(\d+)$/m)?.[1]
  : undefined
const local = 'http://127.0.0.1:' + (port || '5959')

export default mergeConfig(base, defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5960,
    proxy: { '/cms': local, '/runtime.js': local, '/hh-feed': local },
  },
  define: {
    'import.meta.env.VITE_CMS_URL': JSON.stringify('/cms'),
    'import.meta.env.VITE_CMS_PUBLISHABLE_KEY': 'window.R59_PUBLIC_KEY',
    'import.meta.env.VITE_LEGACY_CONTENT_EDITOR': JSON.stringify('false'),
  },
  plugins: [{
    name: 'local-cms-configuration',
    transformIndexHtml: () => [{ tag: 'script', attrs: { src: '/runtime.js' }, injectTo: 'head-prepend' }],
  }],
  // The hh.ru worker updates a bind mount inside this directory.
  build: { outDir: '../local/client', emptyOutDir: false, copyPublicDir: false },
}))
