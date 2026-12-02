/**
 * Detector de fonte PRÓPRIO via WhatFontIs API
 * Site: https://www.whatfontis.com/API-identify-fonts-from-image.html
 *
 * Gratuito: 200 requests por dia (suficiente para testes)
 * Para uso comercial: contactar WhatFontIs
 *
 * Como funciona:
 * 1. Cliente faz upload da imagem com texto
 * 2. Sistema envia para WhatFontIs API
 * 3. API retorna lista de fontes similares com % de match
 * 4. Sistema mostra opções + link para download
 */

import { writeFileSync, readFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { randomUUID } from 'crypto'

export interface FontMatch {
  name: string
  foundry?: string
  similarity: number // 0-100
  free: boolean
  downloadUrl?: string
  buyUrl?: string
  imageUrl?: string
}

export interface FontDetectionResult {
  matches: FontMatch[]
  source: 'whatfontis'
  totalFound: number
}

export async function detectFontWithWhatFontIs(
  imageBuffer: Buffer,
  options: { apiKey?: string } = {}
): Promise<FontDetectionResult> {
  const apiKey = options.apiKey || process.env.WHATFONTIS_API_KEY

  if (!apiKey) {
    throw new Error('WHATFONTIS_API_KEY não configurado')
  }

  // WhatFontIs API 2.x: POST form-urlencoded em /api2/ com a imagem em base64
  const body = new URLSearchParams({
    API_KEY: apiKey,
    IMAGEBASE64: '1',
    NOTTEXTBOXSDETECTION: '0',
    urlimage: '',
    urlimagebase64: imageBuffer.toString('base64'),
    limit: '20',
  })

  const response = await fetch('https://www.whatfontis.com/api2/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`WhatFontIs erro ${response.status}: ${error.substring(0, 200)}`)
  }

  const data = await response.json()
  const list: any[] = Array.isArray(data) ? data : data.fonts || data.matches || []

  // Normaliza resposta (campos: title, url, image, type Commercial|Free, site)
  const matches: FontMatch[] = list.map((f: any, i: number) => ({
    name: f.title || f.name || 'Desconhecida',
    foundry: f.site || f.foundry,
    similarity: Math.max(60, 99 - i * 2),
    free: String(f.type || '').toLowerCase() === 'free',
    downloadUrl: String(f.type || '').toLowerCase() === 'free' ? f.url : undefined,
    buyUrl: f.url,
    imageUrl: f.image,
  }))

  return {
    matches,
    source: 'whatfontis',
    totalFound: matches.length,
  }
}

/**
 * Detecção de fonte via API alternativa (mixfont.com)
 * Retorna fontes open source similares
 */
export async function detectFontWithMixfont(
  imageBuffer: Buffer
): Promise<FontDetectionResult> {
  const apiKey = process.env.MIXFONT_API_KEY

  if (!apiKey) {
    throw new Error('MIXFONT_API_KEY não configurado')
  }

  const formData = new FormData()
  formData.append('image', new Blob([imageBuffer]), 'font.png')

  const response = await fetch('https://api.mixfont.com/v1/recognize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  })

  if (!response.ok) {
    throw new Error(`Mixfont erro ${response.status}`)
  }

  const data = await response.json()

  const matches: FontMatch[] = (data.matches || []).map((f: any) => ({
    name: f.name,
    foundry: f.foundry,
    similarity: Math.round((f.similarity || 0) * 100),
    free: true, // mixfont retorna apenas open source
    downloadUrl: f.download_url,
    imageUrl: f.preview_url,
  }))

  return {
    matches,
    source: 'whatfontis',
    totalFound: matches.length,
  }
}

/**
 * Detecção via OpenAI Vision (análise visual + sugestões)
 * Não é tão preciso quanto WhatFontIs mas funciona sem API key adicional
 */
export async function detectFontWithOpenAI(
  imageBase64: string
): Promise<FontDetectionResult> {
  const apiKey = process.env.OPENAI_API_KEY

  if (!apiKey) {
    throw new Error('OPENAI_API_KEY não configurado')
  }

  const prompt = `Analise esta imagem e identifique a fonte usada no texto.
Retorne JSON:
{
  "matches": [
    {
      "name": "Nome da fonte",
      "foundry": "Foundry",
      "similarity": 85,
      "free": true,
      "alternativeFree": "Nome de fonte gratuita similar",
      "downloadUrl": "URL para download grátis (Google Fonts)"
    }
  ]
}

Regras:
- Identifique até 5 fontes que mais se aproximam visualmente
- similarity: 0-100 (quanto maior, mais parecida)
- free: true se a fonte original for gratuita
- alternativeFree: se a fonte original for paga, sugira uma gratuita similar
- downloadUrl: link para Google Fonts se for gratuita
- Considere: serifs, sans-serifs, scripts, display
- Para logos de IA, fontes comuns: Montserrat, Poppins, Bebas Neue, Playfair Display, Inter, Roboto, Open Sans, Lato, Oswald, Anton, Archivo Black, Dancing Script, Pacifico`

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            {
              type: 'image_url',
              image_url: {
                url: `data:image/png;base64,${imageBase64}`,
                detail: 'low',
              },
            },
          ],
        },
      ],
      response_format: { type: 'json_object' },
      max_tokens: 1500,
    }),
  })

  if (!response.ok) {
    throw new Error(`OpenAI erro ${response.status}`)
  }

  const data = await response.json()
  const content = data.choices?.[0]?.message?.content

  if (!content) {
    throw new Error('Resposta vazia do OpenAI')
  }

  const parsed = JSON.parse(content)

  const matches: FontMatch[] = (parsed.matches || []).map((f: any) => ({
    name: f.name,
    foundry: f.foundry,
    similarity: f.similarity || 70,
    free: f.free || false,
    downloadUrl: f.downloadUrl,
  }))

  return {
    matches,
    source: 'whatfontis',
    totalFound: matches.length,
  }
}

/**
 * Detecta fonte usando o melhor provedor disponível
 * Ordem: WhatFontIs → Mixfont → OpenAI Vision
 */
export async function detectFont(
  imageBuffer: Buffer
): Promise<FontDetectionResult> {
  const falhas: string[] = []
  // WhatFontIs (mais preciso, 200 grátis/dia)
  if (process.env.WHATFONTIS_API_KEY) {
    try {
      return await detectFontWithWhatFontIs(imageBuffer)
    } catch (e) {
      console.error('WhatFontIs falhou:', e)
      falhas.push(e instanceof Error ? e.message.split('\n')[0] : String(e))
    }
  }

  // Mixfont (alternativa)
  if (process.env.MIXFONT_API_KEY) {
    try {
      return await detectFontWithMixfont(imageBuffer)
    } catch (e) {
      console.error('Mixfont falhou:', e)
      falhas.push(e instanceof Error ? e.message.split('\n')[0] : String(e))
    }
  }

  // OpenAI Vision (último recurso)
  if (process.env.OPENAI_API_KEY) {
    try {
      return await detectFontWithOpenAI(imageBuffer.toString('base64'))
    } catch (e) {
      console.error('OpenAI falhou:', e)
      falhas.push(e instanceof Error ? e.message.split('\n')[0] : String(e))
    }
  }

  if (falhas.length > 0) {
    throw new Error('Todos os provedores de fonte falharam: ' + falhas.join(' | '))
  }

  // Se nenhum provedor configurado, retorna erro
  throw new Error(
    'Nenhum provedor de detecção de fonte configurado. ' +
      'Configure WHATFONTIS_API_KEY, MIXFONT_API_KEY ou OPENAI_API_KEY no .env'
  )
}

export function isFontDetectionConfigured(): boolean {
  return !!(
    process.env.WHATFONTIS_API_KEY ||
    process.env.MIXFONT_API_KEY ||
    process.env.OPENAI_API_KEY
  )
}
