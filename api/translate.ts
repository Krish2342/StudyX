import type { IncomingMessage, ServerResponse } from 'node:http'

export default async function handler(req: IncomingMessage & { body?: any }, res: ServerResponse & { status: (code: number) => any; json: (data: any) => any }) {
  if (req.method !== 'POST') {
    res.statusCode = 405
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: 'METHOD_NOT_ALLOWED' }))
    return
  }

  let bodyData = req.body
  if (!bodyData) {
    let raw = ''
    for await (const chunk of req) {
      raw += chunk
    }
    try {
      bodyData = JSON.parse(raw || '{}')
    } catch {
      bodyData = {}
    }
  }

  const { text, sourceLanguage, targetLanguage } = bodyData || {}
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

  try {
    const gUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(text)}`
    const response = await fetch(gUrl)
    if (!response.ok) throw new Error(`Google HTTP ${response.status}`)
    const data = await response.json()
    const translated = data[0].map((s: [string, ...unknown[]]) => s[0]).join('')
    res.statusCode = 200
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ text: translated, provider: 'Google Translate' }))
  } catch (err) {
    res.statusCode = 500
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'TRANSLATION_FAILED' }))
  }
}
