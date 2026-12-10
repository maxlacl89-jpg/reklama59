import { mergeConfig, defineConfig } from 'vite'
import base from './vite.config'

export default mergeConfig(base, defineConfig({
  define: {
    'import.meta.env.VITE_CMS_URL': JSON.stringify('/cms'),
    'import.meta.env.VITE_CMS_PUBLISHABLE_KEY': 'window.R59_PUBLIC_KEY',
    'import.meta.env.VITE_LEGACY_CONTENT_EDITOR': JSON.stringify('false'),
  },
  plugins: [{
    name: 'local-cms-configuration',
    transformIndexHtml: () => [{ tag: 'script', attrs: { src: '/runtime.js' }, injectTo: 'head-prepend' }],
  }],
  build: { outDir: '../local/client', emptyOutDir: true, copyPublicDir: false },
}))
