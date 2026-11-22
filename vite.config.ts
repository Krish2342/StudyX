import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

function translatePlugin(): Plugin {
  return {
    name: 'studyx-translate-api',
    configureServer(server) {
      server.middlewares.use('/api/translate', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'METHOD_NOT_ALLOWED' }))
          return
        }

        let body = ''
        req.on('data', (chunk) => {
          body += chunk
        })
        req.on('end', async () => {
          try {
            const { text, sourceLanguage, targetLanguage } = JSON.parse(body || '{}')
            if (!text || typeof text !== 'string') {
              res.statusCode = 400
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ error: 'INVALID_INPUT' }))
              return
            }

            const langCodes: Record<string, string> = {
              English: 'en',
              Hindi: 'hi',
              Gujarati: 'gu',
              Marathi: 'mr',
              Bengali: 'bn',
            }

            const sl = langCodes[sourceLanguage] || 'auto'
            const tl = langCodes[targetLanguage] || 'hi'

            const gUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(text)}`
            const response = await fetch(gUrl)
            if (!response.ok) {
              throw new Error(`Google HTTP ${response.status}`)
            }
            const data = (await response.json()) as Array<Array<[string, ...unknown[]]>>
            const translated = data[0].map((s) => s[0]).join('')
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ text: translated, provider: 'Google Translate' }))
          } catch (err: unknown) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'TRANSLATION_FAILED' }))
          }
        })
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), translatePlugin()],
  resolve: {
    alias: {
      // Lets us write `@/components/...` instead of `../../components/...`
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
