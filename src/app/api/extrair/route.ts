import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'
import { executePipeline, PipelineOptions } from '@/lib/external-apis/pipeline'

export const runtime = 'nodejs'
export const maxDuration = 300 // 5 minutos para pipeline completo

interface ExtrairRequest {
  imageData: string
  options: {
    upscale: boolean
    analyze: boolean
    removeBackground: boolean
    vectorize: boolean
    upscaleScale?: number
    fundoBranco?: boolean
    maxCores?: number
    forcarPretoBranco?: boolean
  }
}

export async function POST(req: NextRequest) {
  const startTime = Date.now()
  try {
    const body: ExtrairRequest = await req.json()
    const { imageData, options } = body

    if (!imageData || !imageData.startsWith('data:image')) {
      return NextResponse.json({ error: 'Imagem inválida' }, { status: 400 })
    }

    // Verifica créditos - pipeline completo custa 5 créditos
    const CREDITOS_PIPELINE = 5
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
        if (!planoAtivo && user.credits < CREDITOS_PIPELINE) {
          return NextResponse.json(
            {
              error: 'Créditos insuficientes',
              detalhe: `Pipeline completo custa ${CREDITOS_PIPELINE} créditos. Você tem ${user.credits}.`,
              needsPayment: true,
              creditosNecessarios: CREDITOS_PIPELINE,
            },
            { status: 402 }
          )
        }
        if (!planoAtivo) {
          await db.user.update({
            where: { id: user.id },
            data: { credits: { decrement: CREDITOS_PIPELINE } },
          })
        }
      }
    }

    const base64Data = imageData.split(',')[1]
    const imgBuffer = Buffer.from(base64Data, 'base64')

    // Executa pipeline
    const pipelineOptions: PipelineOptions = {
      upscale: options.upscale,
      analyze: options.analyze,
      removeBackground: options.removeBackground,
      vectorize: options.vectorize,
      upscaleScale: options.upscaleScale,
      fundoBranco: options.fundoBranco,
      maxCores: options.maxCores,
      forcarPretoBranco: options.forcarPretoBranco,
    }

    const result = await executePipeline(imgBuffer, pipelineOptions)

    // Registra uso
    if (userId) {
      try {
        await db.usoCredito.create({
          data: {
            userId,
            acao: 'pipeline_extrair',
            creditos: CREDITOS_PIPELINE,
          },
        })
      } catch (e) {
        console.error('Erro ao registrar uso:', e)
      }
    }

    // Converte buffers para base64 para enviar na resposta
    const response: any = {
      svg: result.svg,
      elementos: result.elementos.map((e) => ({
        nome: e.nome,
        tipo: e.tipo,
        cor: e.cor,
        svg: e.svg,
      })),
      steps: result.steps,
      estatisticas: {
        custoTotal: result.custoTotal,
        duracaoTotalMs: result.duracaoTotalMs,
        provedores: result.provedores,
        creditosUsados: CREDITOS_PIPELINE,
      },
    }

    if (result.enhancedImage) {
      response.enhancedImage = `data:image/png;base64,${result.enhancedImage.toString('base64')}`
    }
    if (result.noBackgroundImage) {
      response.noBackgroundImage = `data:image/png;base64,${result.noBackgroundImage.toString('base64')}`
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error('Erro no pipeline:', error)
    return NextResponse.json(
      {
        error: 'Erro no processamento',
        detalhe: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}
