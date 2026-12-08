import { readFileSync } from 'node:fs'
import { Agent } from 'node:https'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ command, mode, isPreview }) => {
  const plugins = [react(), tailwind()]
  if (command !== 'serve') return {
    plugins,
    build: { rolldownOptions: { output: { codeSplitting: { groups: [
      { name: 'react-runtime', test: /[/\\]node_modules[/\\](react|react-dom|scheduler)[/\\]/ },
    ] } } } },
  }

  const env = loadEnv(mode, process.cwd(), '')
  const certPath = env.DEV_HTTPS_CERT
  const keyPath = env.DEV_HTTPS_KEY
  if (!certPath || !keyPath) {
    throw new Error('Set DEV_HTTPS_CERT and DEV_HTTPS_KEY to your local development PEM certificate and key.')
  }
  const cert = readFileSync(certPath)
  const https = { cert, key: readFileSync(keyPath), passphrase: env.DEV_HTTPS_PASSPHRASE }
  const upstream = new URL(env.DEV_API_TARGET ?? 'https://localhost:5080')
  if (upstream.protocol !== 'https:' || upstream.hostname !== 'localhost' || upstream.username || upstream.password ||
      upstream.pathname !== '/' || upstream.search || upstream.hash) {
    throw new Error('DEV_API_TARGET must be a loopback HTTPS origin on localhost.')
  }
  const proxy = {
    '/api': { target: upstream.origin, changeOrigin: false, secure: true,
      agent: new Agent({ ca: env.DEV_API_CA ? readFileSync(env.DEV_API_CA) : cert }) },
  }
  const port = Number(env.DEV_HTTPS_PORT ?? 5173)
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('DEV_HTTPS_PORT must be a valid unprivileged port.')
  const listener = { host: 'localhost', port, strictPort: true, https, proxy }
  return { plugins, ...(isPreview ? { preview: listener } : { server: listener }) }
})
