import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'
import { vectorizeWithVectorizerAI, isVectorizerAIConfigured } from '@/lib/external-apis/vectorizer-ai'
import { upscaleWithRealESRGAN, isUpscaleConfigured } from '@/lib/external-apis/upscale'
import { removeBackground, isBackgroundRemovalConfigured } from '@/lib/external-apis/background-removal'
import { vectorizeWithVTracer } from '@/lib/external-apis/vtracer'

export const runtime = 'nodejs'
export const maxDuration = 300

// Prompt profissional de vetorização FLAT 2D
const FLAT_VECTOR_PROMPT = `Convert the reference image into a high-quality, ultra-detailed FLAT 2D VECTOR ILLUSTRATION, with 4K ultra-high resolution.

1. ORIGINAL DESIGN PRESERVATION
Preserve the original composition, geometry, shapes, proportions, typography, symbols, outlines and visual identity.
Maintain the exact positioning and relationship between all elements.
Preserve all visible details, including small internal shapes, cutouts, decorative elements and fine lines.
Do not unnecessarily redesign, simplify or alter the original artwork.

2. SOLID COLOR CONVERSION
Completely remove all gradients, color transitions and tonal variations.
Eliminate transparency, opacity effects, translucent overlays and blending.
Remove shadows, highlights, reflections, lighting effects, glow and 3D appearances.
Replace every gradient or tonal variation with a uniform, solid, fully opaque color.
Use clean, consistent, 100% opaque flat color fills.
Maintain the original color palette as closely as possible.
Each individual area must have a single, consistent solid color.
No alpha transparency, no fading, no blur and no semi-transparent elements.

3. INTELLIGENT AI RECONSTRUCTION
Carefully analyze the entire reference image.
In areas that are unclear, partially hidden, damaged, blurred, incomplete or difficult to identify, intelligently reconstruct and reimagine the missing visual information.
Infer missing shapes, contours, patterns and details based on the surrounding elements and the original design language.
Ensure reconstructed areas blend naturally and consistently with the existing artwork.
Maintain visual continuity, symmetry where appropriate, and coherent geometry.
Do not leave unfinished, distorted, blank or fragmented areas.
Prioritize fidelity to the original design while using intelligent reconstruction only where necessary.

4. VECTOR GRAPHIC STYLE
Professional Flat 2D vector aesthetic.
Crisp, precise and well-defined edges.
Clean geometric shapes and smooth contours.
Uniform solid color regions.
Sharp internal details and clearly separated elements.
No textures, no grain, no gradients, no shadows and no dimensional effects.

5. BACKGROUND AND OUTPUT QUALITY
Pure white background (#FFFFFF).
Ultra-sharp details.
4K resolution (3840 × 2160).
Professional graphic design quality.
Clean, precise and production-ready visual appearance.

FINAL RESULT:
A highly detailed, professionally refined Flat 2D vector-style illustration, faithfully preserving the original artwork, with perfectly uniform solid colors, 100% opacity, no gradients or transparency, and intelligently reconstructed missing or unclear areas.`

interface ReconstruirRequest {
  imageData: string
  options: {
    // Etapa 1: Pré-processamento
    ampliar?: boolean // ampliar imagem (upscale)
    aumentarResolucao?: boolean // aumentar resolução 4K
    extender?: boolean // extender bordas da imagem
    removerFundo?: boolean // remover fundo
    // Etapa 2: Vetorização
    vetorizar?: boolean // converter para SVG
    // Modo
    modo: 'preview' | 'production' // preview = grátis com watermark, production = cobra créditos
  }
}

export async function POST(req: NextRequest) {
  const startTime = Date.now()
  try {
    const body: ReconstruirRequest = await req.json()
    const { imageData, options } = body

    if (!imageData || !imageData.startsWith('data:image')) {
      return NextResponse.json({ error: 'Imagem inválida' }, { status: 400 })
    }

    const base64Data = imageData.split(',')[1]
    let imgBuffer = Buffer.from(base64Data, 'base64')

    // Verifica créditos (só cobra em production)
    let userId: string | null = null
    const cookieStore = await cookies()
    const session = cookieStore.get('vetorizar_session')?.value
    if (session) {
      const id = session.split(':')[0]
      const user = await db.user.findUnique({ where: { id } })
      if (user) userId = user.id
    }

    // Preview é grátis - não cobra créditos
    // Production cobra: 1 crédito por upscale + 1 por remove.bg + 3 por vetorizar = 5 total
    const CREDITOS_PRODUCTION = 5
    if (options.modo === 'production' && userId) {
      const user = await db.user.findUnique({ where: { id: userId } })
      if (user) {
        const planoAtivo =
          (user.plano === 'mensal' || user.plano === 'anual') &&
          user.planoAte &&
          user.planoAte > new Date()
        if (!planoAtivo && user.credits < CREDITOS_PRODUCTION) {
          return NextResponse.json(
            {
              error: 'Créditos insuficientes',
              detalhe: `Esta operação custa ${CREDITOS_PRODUCTION} créditos. Você tem ${user.credits}.`,
              needsPayment: true,
            },
            { status: 402 }
          )
        }
        if (!planoAtivo) {
          await db.user.update({
            where: { id: user.id },
            data: { credits: { decrement: CREDITOS_PRODUCTION } },
          })
        }
      }
    }

    const steps: any[] = []
    let custoTotal = 0

    // ===== ETAPA 1.1: AMPLIAR / AUMENTAR RESOLUÇÃO =====
    if (options.ampliar || options.aumentarResolucao) {
      const step = { name: options.aumentarResolucao ? 'Aumentar resolução 4K' : 'Ampliar imagem', status: 'running' }
      steps.push(step)
      try {
        if (isUpscaleConfigured()) {
          const scale = options.aumentarResolucao ? 4 : 2
          const result = await upscaleWithRealESRGAN(imgBuffer, { scale })
          imgBuffer = result.buffer
          custoTotal += result.cost
          step.status = 'done'
          step.message = `${result.width}×${result.height}px (${result.scale}x)`
          step.cost = result.cost
        } else {
          step.status = 'skipped'
          step.message = 'Replicate não configurado'
        }
      } catch (e: any) {
        step.status = 'error'
        step.message = e.message
      }
    }

    // ===== ETAPA 1.2: REMOVER FUNDO =====
    if (options.removerFundo) {
      const step = { name: 'Remover fundo', status: 'running' }
      steps.push(step)
      try {
        const result = await removeBackground(imgBuffer, { preferPro: true })
        imgBuffer = result.buffer
        custoTotal += result.cost
        step.status = 'done'
        step.message = `Via ${result.provider}`
        step.cost = result.cost
      } catch (e: any) {
        step.status = 'error'
        step.message = e.message
      }
    }

    // ===== ETAPA 2: VETORIZAR =====
    let svgResult = ''
    if (options.vetorizar) {
      const step = { name: 'Vetorizar (FLAT 2D VECTOR)', status: 'running' }
      steps.push(step)
      try {
        if (isVectorizerAIConfigured()) {
          const result = await vectorizeWithVectorizerAI(imgBuffer, {
            mode: options.modo === 'preview' ? 'test' : 'production',
            grouping: 'stacked',
            curveHandling: 'bezier',
            shapeStacking: 'hierarchical',
            gapFill: 'small-gaps',
          })
          svgResult = result.svg
          custoTotal += result.cost * 0.10
          step.status = 'done'
          step.message = `Via ORVYA PRO (${result.mode}) · ${result.stats?.paths || 0} paths`
          step.cost = result.cost * 0.10
        } else {
          const result = await vectorizeWithVTracer(imgBuffer, {})
          svgResult = result.svg
          step.status = 'done'
          step.message = 'Via VTracer (fallback)'
        }
      } catch (e: any) {
        step.status = 'error'
        step.message = e.message
      }
    }

    // Registra uso se production
    if (options.modo === 'production' && userId) {
      try {
        await db.usoCredito.create({
          data: {
            userId,
            acao: 'reconstruir_flat_vector',
            creditos: CREDITOS_PRODUCTION,
          },
        })
      } catch {}
    }

    // Prepara resposta
    const response: any = {
      steps,
      custoTotal: Number(custoTotal.toFixed(3)),
      duracaoMs: Date.now() - startTime,
      modo: options.modo,
      creditosUsados: options.modo === 'production' ? CREDITOS_PRODUCTION : 0,
      prompt: FLAT_VECTOR_PROMPT,
    }

    if (svgResult) {
      response.svg = svgResult
      // Extrai camadas
      const pathCount = (svgResult.match(/<path/g) || []).length
      const colors = new Set(
        (svgResult.match(/fill="([^"]+)"/g) || []).map((f) => f.match(/fill="([^"]+)"/)?.[1] || '')
      )
      response.stats = { paths: pathCount, colors: colors.size }
    }

    // Inclui imagem processada (preview)
    if (options.ampliar || options.aumentarResolucao || options.removerFundo) {
      response.processedImage = `data:image/png;base64,${imgBuffer.toString('base64')}`
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error('Erro na reconstrução:', error)
    return NextResponse.json(
      {
        error: 'Erro no processamento',
        detalhe: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}
