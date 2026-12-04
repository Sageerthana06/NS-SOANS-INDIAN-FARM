import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'

const publicImagePaths = fs.readdirSync(path.resolve('public'), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(entry.name))
  .map((entry) => '/' + path.relative('public', path.join(entry.parentPath ?? entry.path, entry.name)).split(path.sep).join('/'))

function nsSoansPriceBackendPlugin() {
  const dbPath = path.resolve('src/data/priceDatabase.json')

  function readJsonSafe(filePath, fallback) {
    try {
      if (fs.existsSync(filePath)) {
        return JSON.parse(fs.readFileSync(filePath, 'utf8'))
      }
    } catch (e) {
      console.error('Error reading JSON:', filePath, e)
    }
    return fallback
  }

  const attachMiddleware = (middlewares) => {
    // Public storefront pricing only; do not expose administrative import history.
    middlewares.use('/api/catalog/prices', (req, res, next) => {
      if (req.method !== 'GET') return next()
      const overrides = readJsonSafe(dbPath, {})
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ overrides }))
    })

    middlewares.use('/api/admin/price-state', (req, res, next) => {
      if (req.method !== 'GET') return next()
      res.statusCode = 503
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: 'Admin authentication is not configured.' }))
    })

    middlewares.use('/api/admin/price-bulk-import', (req, res, next) => {
      if (req.method !== 'POST') return next()
      res.statusCode = 503
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ success: false, error: 'Admin authentication is not configured.' }))
    })
  }

  return {
    name: 'ns-soans-price-backend',
    configureServer(server) {
      attachMiddleware(server.middlewares)
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares)
    }
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), nsSoansPriceBackendPlugin()],
  define: {
    'import.meta.env.PUBLIC_IMAGE_PATHS': JSON.stringify(publicImagePaths)
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom', 'zustand'],
          'vendor-ui': ['lucide-react', 'canvas-confetti']
        }
      }
    },
    chunkSizeWarningLimit: 1200
  },
  server: {
    port: 3000,
    open: false,
    proxy: {
      '/api/v1': { target: 'http://localhost:4000', changeOrigin: true }
    }
  }
})
