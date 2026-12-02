/**
 * REMOÇÃO DE FUNDO via Bria API ou remove.bg
 *
 * Bria API: https://bria.ai/api
 *   - Modelo: fast-background-removal
 *   - Preço: ~$0.01-0.05 por imagem
 *   - Excelente para produtos e pessoas
 *
 * remove.bg: https://www.remove.bg/api
 *   - Preço: $0.20 por imagem (mais caro mas muito bom)
 *
 * Fallback: phash + threshold local (grátis mas inferior)
 */
/* eslint-disable @typescript-eslint/no-require-imports */

import { writeFileSync, readFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { randomUUID } from 'crypto'

export interface BackgroundRemovalResult {
  buffer: Buffer
  cost: number // em USD
  provider: 'bria' | 'remove.bg' | 'local'
}

/**
 * Remove fundo via Bria API (preferida - mais barata)
 */
export async function removeBackgroundWithBria(
  imageBuffer: Buffer
): Promise<BackgroundRemovalResult> {
  const apiKey = process.env.BRIA_API_KEY

  if (!apiKey) {
    throw new Error('BRIA_API_KEY não configurado')
  }

  // Bria API endpoint
  const formData = new FormData()
  formData.append('image', new Blob([imageBuffer]), 'image.png')

  const res = await fetch('https://api.bria.ai/api/v1/fast-background-removal', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  })

  if (!res.ok) {
    const error = await res.text()
    throw new Error(`Bria erro ${res.status}: ${error.substring(0, 200)}`)
  }

  const arrayBuffer = await res.arrayBuffer()
  return {
    buffer: Buffer.from(arrayBuffer),
    cost: 0.02, // ~$0.02 por imagem
    provider: 'bria',
  }
}

/**
 * Remove fundo via remove.bg (fallback caro mas excelente)
 */
export async function removeBackgroundWithRemoveBg(
  imageBuffer: Buffer
): Promise<BackgroundRemovalResult> {
  const apiKey = process.env.REMOVEBG_API_KEY

  if (!apiKey) {
    throw new Error('REMOVEBG_API_KEY não configurado')
  }

  const formData = new FormData()
  formData.append('image_file', new Blob([imageBuffer]), 'image.png')
  formData.append('size', 'auto')

  const res = await fetch('https://api.remove.bg/v1.0/removebg', {
    method: 'POST',
    headers: {
      'X-Api-Key': apiKey,
    },
    body: formData,
  })

  if (!res.ok) {
    const error = await res.text()
    throw new Error(`remove.bg erro ${res.status}: ${error.substring(0, 200)}`)
  }

  const arrayBuffer = await res.arrayBuffer()
  return {
    buffer: Buffer.from(arrayBuffer),
    cost: 0.20, // $0.20 por imagem
    provider: 'remove.bg',
  }
}

/**
 * Remove fundo local (fallback gratuito)
 * Usa threshold de cor para detectar fundo branco/preto e tornar transparente
 */
export async function removeBackgroundLocal(
  imageBuffer: Buffer,
  fundoBranco: boolean = true
): Promise<BackgroundRemovalResult> {
  const sharp = require('sharp')

  const targetColor = fundoBranco
    ? { r: 255, g: 255, b: 255 }
    : { r: 0, g: 0, b: 0 }

  const { data, info } = await sharp(imageBuffer, { failOn: 'none' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const threshold = 30

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]

    const diff =
      Math.abs(r - targetColor.r) +
      Math.abs(g - targetColor.g) +
      Math.abs(b - targetColor.b)

    if (diff < threshold * 3) {
      data[i + 3] = 0 // transparente
    }
  }

  const result = await sharp(data, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .png()
    .toBuffer()

  return {
    buffer: result,
    cost: 0,
    provider: 'local',
  }
}

/**
 * Remove fundo usando o melhor provedor disponível
 * Ordem: Bria → remove.bg → local (grátis)
 */
export async function removeBackground(
  imageBuffer: Buffer,
  options: { fundoBranco?: boolean; preferPro?: boolean } = {}
): Promise<BackgroundRemovalResult> {
  const { fundoBranco = true, preferPro = true } = options

  if (preferPro) {
    // Tenta Bria primeiro (mais barato)
    if (process.env.BRIA_API_KEY) {
      try {
        return await removeBackgroundWithBria(imageBuffer)
      } catch (e) {
        console.error('Bria falhou, tentando remove.bg:', e)
      }
    }

    // Tenta remove.bg
    if (process.env.REMOVEBG_API_KEY) {
      try {
        return await removeBackgroundWithRemoveBg(imageBuffer)
      } catch (e) {
        console.error('remove.bg falhou, tentando local:', e)
      }
    }
  }

  // Fallback local (grátis)
  return await removeBackgroundLocal(imageBuffer, fundoBranco)
}

export function isBackgroundRemovalConfigured(): boolean {
  return !!(process.env.BRIA_API_KEY || process.env.REMOVEBG_API_KEY)
}

// ============================================================
// BRIA - GERAÇÃO DE BACKGROUND (imaginar fundo separado)
// ============================================================

export interface BackgroundGenerationOptions {
  // Prompt descrevendo o background desejado
  prompt?: string
  // URL de imagem de referência (opcional)
  referenceImageUrl?: string
  // Resolução de saída
  resolution?: '1k' | '2k' | '4k'
  // Manter sujeito original
  keepSubject?: boolean
}

export interface BackgroundGenerationResult {
  buffer: Buffer
  cost: number // em USD
  provider: 'bria'
}

/**
 * Gera background via Bria API
 * - Pode imaginar fundo separado da imagem
 * - Pode substituir fundo mantendo sujeito
 * - Preço: $0.032 por imagem
 */
export async function generateBackgroundWithBria(
  imageBuffer: Buffer,
  options: BackgroundGenerationOptions = {}
): Promise<BackgroundGenerationResult> {
  const apiKey = process.env.BRIA_API_KEY

  if (!apiKey) {
    throw new Error('BRIA_API_KEY não configurado')
  }

  // Bria endpoint para geração de background
  const formData = new FormData()
  formData.append('image', new Blob([imageBuffer]), 'image.png')

  if (options.prompt) {
    formData.append('prompt', options.prompt)
  }
  if (options.referenceImageUrl) {
    formData.append('reference_image_url', options.referenceImageUrl)
  }
  formData.append('resolution', options.resolution || '2k')
  formData.append('keep_subject', String(options.keepSubject !== false))

  const res = await fetch('https://api.bria.ai/api/v1/background-generation', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  })

  if (!res.ok) {
    const error = await res.text()
    throw new Error(`Bria background gen erro ${res.status}: ${error.substring(0, 200)}`)
  }

  const arrayBuffer = await res.arrayBuffer()
  return {
    buffer: Buffer.from(arrayBuffer),
    cost: 0.032, // $0.032 por imagem
    provider: 'bria',
  }
}

/**
 * ERASE element via Bria
 * Apaga elemento da imagem e reconstrói o fundo atrás
 * - Preço: $0.025 por imagem (com prompt)
 */
export async function eraseElementWithBria(
  imageBuffer: Buffer,
  maskBuffer: Buffer
): Promise<BackgroundGenerationResult> {
  const apiKey = process.env.BRIA_API_KEY

  if (!apiKey) {
    throw new Error('BRIA_API_KEY não configurado')
  }

  const formData = new FormData()
  formData.append('image', new Blob([imageBuffer]), 'image.png')
  formData.append('mask', new Blob([maskBuffer]), 'mask.png')

  const res = await fetch('https://api.bria.ai/api/v1/erase-replace', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  })

  if (!res.ok) {
    const error = await res.text()
    throw new Error(`Bria erase erro ${res.status}: ${error.substring(0, 200)}`)
  }

  const arrayBuffer = await res.arrayBuffer()
  return {
    buffer: Buffer.from(arrayBuffer),
    cost: 0.025,
    provider: 'bria',
  }
}

export function isBackgroundGenerationConfigured(): boolean {
  return !!process.env.BRIA_API_KEY
}
