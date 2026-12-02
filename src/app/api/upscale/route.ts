import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'
import { upscaleWithRealESRGAN, upscaleLocalFallback, isUpscaleConfigured } from '@/lib/external-apis/upscale'

export const runtime = 'nodejs'
export const maxDuration = 120

export async function POST(req: NextRequest) {
  try {
    const { imageData, scale = 2 } = await req.json()

    if (!imageData || !imageData.startsWith('data:image')) {
      return NextResponse.json({ error: 'Imagem inválida' }, { status: 400 })
    }

    // Verifica créditos (1 crédito por upscale)
    let userId: string | null = null
    const cookieStore = await cookies()
    const session = cookieStore.get('vetorizar_session')?.value
    if (session) {
      const id = session.split(':')[0]
      const user = await db.user.findUnique({ where: { id } })
      if (user) {
        userId = user.id
        const planoAtivo =
          (user.plano === 'mensal' || user.plano === 'anual') &&
          user.planoAte &&
          user.planoAte > new Date()
        if (!planoAtivo && user.credits < 1) {
          return NextResponse.json(
            { error: 'Sem créditos', needsPayment: true },
            { status: 402 }
          )
        }
        if (!planoAtivo) {
          await db.user.update({
            where: { id: user.id },
            data: { credits: { decrement: 1 } },
          })
        }
      }
    }

    const base64Data = imageData.split(',')[1]
    const imgBuffer = Buffer.from(base64Data, 'base64')

    let result
    if (isUpscaleConfigured()) {
      result = await upscaleWithRealESRGAN(imgBuffer, { scale })
    } else {
      // Fallback local (grátis)
      result = await upscaleLocalFallback(imgBuffer, scale)
    }

    // Registra uso
    if (userId) {
      try {
        await db.usoCredito.create({
          data: { userId, acao: 'upscale', creditos: 1 },
        })
      } catch {}
    }

    return NextResponse.json({
      upscaledImage: `data:image/png;base64,${result.buffer.toString('base64')}`,
      width: result.width,
      height: result.height,
      scale: result.scale,
      cost: result.cost,
      provider: isUpscaleConfigured() ? 'Real-ESRGAN' : 'Local (sharp)',
    })
  } catch (error) {
    console.error('Erro no upscale:', error)
    return NextResponse.json(
      {
        error: 'Erro no upscale',
        detalhe: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}
