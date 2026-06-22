import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],

  server: {
    port: 5173,
    strictPort: true,

    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        secure: false,

        rewrite: (path) => path, // explicit passthrough

        configure: (proxy) => {
          proxy.on('error', (err, req, res) => {
            console.error('Proxy error:', err.message)

            if (res && !res.headersSent) {
              res.writeHead(502, {
                'Content-Type': 'application/json'
              })

              res.end(JSON.stringify({
                detail: 'Backend is not available'
              }))
            }
          })
        }
      }
    }
  }
})