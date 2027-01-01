import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback
  return value.toLowerCase() === 'true'
}

function parsePort(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535 ? parsed : fallback
}

function parseAllowedHosts(value: string | undefined, isDev: boolean): true | string[] {
  if (!value) return isDev ? true : []
  if (value.trim() === '*') return true
  return value
      .split(',')
      .map((host) => host.trim())
      .filter(Boolean)
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const isProd = mode === 'production'

  const host = env.VITE_HOST || '0.0.0.0'
  const port = parsePort(env.VITE_PORT, 5173)
  const previewHost = env.VITE_PREVIEW_HOST || host
  const previewPort = parsePort(env.VITE_PREVIEW_PORT, 4173)
  const allowedHosts = parseAllowedHosts(env.VITE_ALLOWED_HOSTS, !isProd)

  return {
    base: env.VITE_BASE_PATH || '/',
    plugins: [vue(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      host,
      port,
      allowedHosts,
    },
    preview: {
      host: previewHost,
      port: previewPort,
      allowedHosts,
    },
    build: {
      outDir: env.VITE_OUT_DIR || 'dist',
      sourcemap: parseBoolean(env.VITE_SOURCEMAP, !isProd),
    },
  }
})
