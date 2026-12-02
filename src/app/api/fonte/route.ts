import { NextRequest, NextResponse } from 'next/server'
import { detectFont, isFontDetectionConfigured } from '@/lib/external-apis/font-detection-real'

export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  try {
    const { imageData } = await req.json()

    if (!imageData || !imageData.startsWith('data:image')) {
      return NextResponse.json({ error: 'Imagem inválida' }, { status: 400 })
    }

    if (!isFontDetectionConfigured()) {
      return NextResponse.json(
        {
          error: 'Detecção de fonte não configurada',
          detalhe:
            'Configure WHATFONTIS_API_KEY, MIXFONT_API_KEY ou OPENAI_API_KEY no .env.local',
          needsConfig: true,
        },
        { status: 503 }
      )
    }

    const base64Data = imageData.split(',')[1]
    const imgBuffer = Buffer.from(base64Data, 'base64')

    const result = await detectFont(imgBuffer)

    return NextResponse.json({
      matches: result.matches,
      totalFound: result.totalFound,
      source: result.source,
    })
  } catch (error) {
    console.error('Erro ao detectar fonte:', error)
    return NextResponse.json(
      {
        error: 'Erro ao detectar fonte',
        detalhe: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}
