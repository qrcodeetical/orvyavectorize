/**
 * UPSCALE de imagem via Replicate (Real-ESRGAN)
 * Site: https://replicate.com/nightmareai/real-esrgan
 * Preço: $0.006 por imagem (super barato!)
 *
 * Melhora a imagem ANTES da vetorização:
 * - Aumenta resolução até 4x
 * - Reconstrói detalhes perdidos
 * - Melhora texturas e bordas
 * - Opcional: face_enhance para melhorar rostos
 */
/* eslint-disable @typescript-eslint/no-require-imports */

import { writeFile, readFile } from 'fs/promises'
import { join } from 'path'
import { tmpdir } from 'os'
import { randomUUID } from 'crypto'

export interface UpscaleOptions {
  // Fator de upscale (2, 3, 4)
  scale?: number
  // Melhorar rostos (GFPGAN)
  faceEnhance?: boolean
}

export interface UpscaleResult {
  buffer: Buffer
  width: number
  height: number
  cost: number // em USD
  scale: number
}

const REPLICATE_API_URL = 'https://api.replicate.com/v1'

export async function upscaleWithRealESRGAN(
  imageBuffer: Buffer,
  options: UpscaleOptions = {}
): Promise<UpscaleResult> {
  const apiToken = process.env.REPLICATE_API_TOKEN

  if (!apiToken) {
    throw new Error('REPLICATE_API_TOKEN não configurado')
  }

  const scale = options.scale || 4
  const faceEnhance = options.faceEnhance || false

  // Passo 1: Fazer upload da imagem para o Replicate (usa file API)
  // Replicate aceita data URI em input, mas para arquivos grandes usa file API
  const formData = new FormData()
  formData.append('content', new Blob([imageBuffer]), 'image.png')

  const uploadRes = await fetch(`${REPLICATE_API_URL}/files`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
    },
    body: formData,
  })

  if (!uploadRes.ok) {
    throw new Error(`Upload falhou: ${uploadRes.status}`)
  }

  const uploadData = await uploadRes.json()
  const fileUri = uploadData.urls?.get || uploadData.id

  // Passo 2: Criar predição
  const predictRes = await fetch(`${REPLICATE_API_URL}/models/nightmareai/real-esrgan/predictions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
      Prefer: 'wait', // aguarda conclusão (até 60s)
    },
    body: JSON.stringify({
      input: {
        image: fileUri,
        scale,
        face_enhance: faceEnhance,
      },
    }),
  })

  if (!predictRes.ok) {
    const error = await predictRes.text()
    throw new Error(`Predição falhou: ${predictRes.status} - ${error.substring(0, 200)}`)
  }

  const prediction = await predictRes.json()

  // Se ainda está processando, faz polling
  let finalPrediction = prediction
  let attempts = 0
  while (finalPrediction.status === 'starting' || finalPrediction.status === 'processing') {
    if (attempts++ > 60) {
      throw new Error('Timeout no upscale')
    }
    await new Promise((r) => setTimeout(r, 2000))

    const checkRes = await fetch(finalPrediction.urls.get, {
      headers: { Authorization: `Bearer ${apiToken}` },
    })
    finalPrediction = await checkRes.json()
  }

  if (finalPrediction.status !== 'succeeded') {
    throw new Error(`Upscale falhou: ${finalPrediction.error || finalPrediction.status}`)
  }

  // Pega URL de saída
  const outputUrl = Array.isArray(finalPrediction.output)
    ? finalPrediction.output[0]
    : finalPrediction.output

  // Download da imagem melhorada
  const downloadRes = await fetch(outputUrl)
  if (!downloadRes.ok) {
    throw new Error(`Download falhou: ${downloadRes.status}`)
  }

  const arrayBuffer = await downloadRes.arrayBuffer()
  const enhancedBuffer = Buffer.from(arrayBuffer)

  // Pega dimensões via sharp (lazy load para evitar problemas)
  const sharp = require('sharp')
  const meta = await sharp(enhancedBuffer).metadata()

  return {
    buffer: enhancedBuffer,
    width: meta.width || 0,
    height: meta.height || 0,
    cost: 0.006, // $0.006 por imagem
    scale,
  }
}

// Upscale local usando sharp (fallback gratuito, sem IA)
// Apenas redimensiona sem reconstruir detalhes - qualidade inferior
export async function upscaleLocalFallback(
  imageBuffer: Buffer,
  scale: number = 2
): Promise<UpscaleResult> {
  const sharp = require('sharp')
  const meta = await sharp(imageBuffer).metadata()

  const newWidth = (meta.width || 1000) * scale
  const newHeight = (meta.height || 1000) * scale

  const enhanced = await sharp(imageBuffer)
    .resize(newWidth, newHeight, {
      fit: 'fill',
      kernel: 'lanczos3', // melhor kernel para upscale
    })
    .png()
    .toBuffer()

  return {
    buffer: enhanced,
    width: newWidth,
    height: newHeight,
    cost: 0,
    scale,
  }
}

export function isUpscaleConfigured(): boolean {
  return !!process.env.REPLICATE_API_TOKEN
}
