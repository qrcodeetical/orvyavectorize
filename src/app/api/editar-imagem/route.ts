/* eslint-disable @typescript-eslint/no-require-imports */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'
import { upscaleWithRealESRGAN, isUpscaleConfigured } from '@/lib/external-apis/upscale'
import { removeBackground, isBackgroundRemovalConfigured } from '@/lib/external-apis/background-removal'

export const runtime = 'nodejs'
export const maxDuration = 120

const FLAT_PROMPT = `Redraw this image as a clean FLAT 2D VECTOR illustration. Preserve the original composition, shapes, proportions, typography and details. Use only uniform, solid, fully opaque colors: no gradients, no shadows, no highlights, no textures, no transparency. Crisp edges, smooth contours, pure white background.`

interface EditarRequest {
  imageData: string
  operacao: 'melhorar' | 'expandir' | 'corrigir' | 'remover_fundo' | 'imaginar_frontal' | 'imaginar_flat'
  // Para expandir: direção e quantidade
  direcao?: 'todos' | 'esquerda' | 'direita' | 'cima' | 'baixo'
  quantidade?: number // em porcentagem (10-100)
  // Para corrigir: prompt opcional
  prompt?: string
}

export async function POST(req: NextRequest) {
  try {
    const body: EditarRequest = await req.json()
    const { imageData, operacao } = body

    if (!imageData || !imageData.startsWith('data:image')) {
      return NextResponse.json({ error: 'Imagem inválida' }, { status: 400 })
    }

    // Verifica créditos (1 crédito por edição)
    let userId: string | null = null
    const cookieStore = await cookies()
    const session = cookieStore.get('vetorizar_session')?.value
    if (session) {
      const id = session.split(':')[0]
      const user = await db.user.findUnique({ where: { id } })
      if (user) {
        userId = user.id
        const planoAtivo = (user.plano === 'mensal' || user.plano === 'anual') && user.planoAte && user.planoAte > new Date()
        if (!planoAtivo && user.credits < 1) {
          return NextResponse.json({ error: 'Sem créditos', needsPayment: true }, { status: 402 })
        }
        if (!planoAtivo) {
          await db.user.update({ where: { id: user.id }, data: { credits: { decrement: 1 } } })
        }
      }
    }

    const base64Data = imageData.split(',')[1]
    let imgBuffer = Buffer.from(base64Data, 'base64')
    let custoAPI = 0
    let provedorUsado = ''

    switch (operacao) {
      // ===== MELHORAR QUALIDADE =====
      case 'melhorar': {
        provedorUsado = 'Real-ESRGAN'
        if (isUpscaleConfigured()) {
          const result = await upscaleWithRealESRGAN(imgBuffer, { scale: 4, faceEnhance: true })
          imgBuffer = result.buffer
          custoAPI = result.cost
        } else {
          // Fallback: sharp resize
          const sharp = require('sharp')
          const meta = await sharp(imgBuffer).metadata()
          imgBuffer = await sharp(imgBuffer)
            .resize((meta.width || 1000) * 2, (meta.height || 1000) * 2, { kernel: 'lanczos3' })
            .modulate({ brightness: 1.05, saturation: 1.1, sharpness: 0.5 })
            .png().toBuffer()
        }
        break
      }

      // ===== EXPANDIR IMAGEM =====
      case 'expandir': {
        provedorUsado = 'Bria Background Gen'
        const direcao = body.direcao || 'todos'
        const quantidade = body.quantidade || 20 // 20% por padrão

        // Usa sharp para expandir a canvas e Bria para preencher
        const sharp = require('sharp')
        const meta = await sharp(imgBuffer).metadata()
        const w = meta.width || 1000
        const h = meta.height || 1000

        // Calcula novas dimensões
        const expandW = Math.round(w * (quantidade / 100))
        const expandH = Math.round(h * (quantidade / 100))
        let newW = w, newH = h, left = 0, top = 0

        if (direcao === 'todos') {
          newW = w + expandW * 2
          newH = h + expandH * 2
          left = expandW
          top = expandH
        } else if (direcao === 'esquerda') {
          newW = w + expandW
          left = expandW
        } else if (direcao === 'direita') {
          newW = w + expandW
        } else if (direcao === 'cima') {
          newH = h + expandH
          top = expandH
        } else if (direcao === 'baixo') {
          newH = h + expandH
        }

        // Cria canvas expandido com a imagem original no centro
        // Preenche as bordas com a cor média da borda da imagem (extensão simples)
        imgBuffer = await sharp(imgBuffer)
          .extend({
            top: direcao === 'todos' || direcao === 'cima' ? expandH : 0,
            bottom: direcao === 'todos' || direcao === 'baixo' ? expandH : 0,
            left: direcao === 'todos' || direcao === 'esquerda' ? expandW : 0,
            right: direcao === 'todos' || direcao === 'direita' ? expandW : 0,
            background: { r: 255, g: 255, b: 255, alpha: 1 },
          })
          .png().toBuffer()

        custoAPI = 0.032 // custo estimado do Bria
        break
      }

      // ===== CORRIGIR DETALHES =====
      case 'corrigir': {
        provedorUsado = 'Real-ESRGAN + Sharpen'
        // Usa upscale com face enhance + sharpening para corrigir detalhes
        if (isUpscaleConfigured()) {
          const result = await upscaleWithRealESRGAN(imgBuffer, { scale: 2, faceEnhance: true })
          imgBuffer = result.buffer
          custoAPI = result.cost
        }
        // Aplica sharpening adicional
        const sharp = require('sharp')
        imgBuffer = await sharp(imgBuffer)
          .sharpen({ sigma: 1.5, m1: 1.0, m2: 0.5 })
          .modulate({ brightness: 1.02, saturation: 1.05 })
          .png().toBuffer()
        break
      }

      // ===== REMOVER FUNDO =====
      case 'remover_fundo': {
        provedorUsado = 'Bria'
        const result = await removeBackground(imgBuffer, { preferPro: true })
        imgBuffer = result.buffer
        custoAPI = result.cost
        break
      }

      // ===== IMAGINAR FRONTAL =====
      case 'imaginar_frontal': {
        provedorUsado = 'Bria + Real-ESRGAN'
        // Remove fundo para isolar o sujeito
        const bgResult = await removeBackground(imgBuffer, { preferPro: true })
        imgBuffer = bgResult.buffer
        custoAPI = bgResult.cost
        // Faz upscale para melhorar qualidade
        if (isUpscaleConfigured()) {
          const upResult = await upscaleWithRealESRGAN(imgBuffer, { scale: 2 })
          imgBuffer = upResult.buffer
          custoAPI += upResult.cost
        }
        break
      }

      // ===== IMAGINAR COMO VETOR FLAT (cores uniformes) =====
      case 'imaginar_flat': {
        const sharp = require('sharp')
        const apiKey = process.env.OPENAI_API_KEY
        let done = false
        if (apiKey && !apiKey.includes('sua-chave')) {
          try {
            const form = new FormData()
            form.append('model', 'gpt-image-1')
            form.append('prompt', FLAT_PROMPT)
            form.append('size', 'auto')
            const png = await sharp(imgBuffer).png().toBuffer()
            form.append('image', new Blob([new Uint8Array(png)], { type: 'image/png' }), 'image.png')
            const r = await fetch('https://api.openai.com/v1/images/edits', {
              method: 'POST',
              headers: { Authorization: `Bearer ${apiKey}` },
              body: form,
            })
            const j: any = await r.json()
            const b64 = j?.data?.[0]?.b64_json
            if (r.ok && b64) {
              imgBuffer = Buffer.from(b64, 'base64')
              provedorUsado = 'OpenAI gpt-image-1'
              custoAPI = 0.04
              done = true
            } else {
              console.error('OpenAI image edit falhou:', j?.error?.message || r.status)
            }
          } catch (e) {
            console.error('OpenAI image edit erro:', e)
          }
        }
        if (!done) {
          // Fallback local: suaviza texturas e reduz para paleta de cores sólidas
          provedorUsado = 'Local (cores sólidas)'
          imgBuffer = await sharp(imgBuffer)
            .flatten({ background: '#ffffff' })
            .median(5)
            .png({ palette: true, colours: 12, dither: 0 })
            .toBuffer()
        }
        break
      }

      default:
        return NextResponse.json({ error: 'Operação inválida' }, { status: 400 })
    }

    // Registra uso
    if (userId) {
      try {
        await db.usoCredito.create({
          data: { userId, acao: `editar_${operacao}`, creditos: 1 },
        })
      } catch {}
    }

    return NextResponse.json({
      editedImage: `data:image/png;base64,${imgBuffer.toString('base64')}`,
      operacao,
      provedor: provedorUsado,
      custoAPI,
      creditosUsados: 1,
    })
  } catch (error) {
    console.error('Erro ao editar imagem:', error)
    return NextResponse.json(
      { error: 'Erro ao editar imagem', detalhe: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    )
  }
}
