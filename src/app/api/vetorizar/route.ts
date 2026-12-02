import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'
import { vectorizeWithVectorizerAI, isVectorizerAIConfigured } from '@/lib/external-apis/vectorizer-ai'
import { vectorizeWithVTracer, isVTracerAvailable } from '@/lib/external-apis/vtracer'

export const runtime = 'nodejs'
export const maxDuration = 120

interface VetorizarRequest {
  imageData: string
  config: {
    suavidade: number
    detalhe: number
    maxCores: number
    removerFundo: boolean
    corFundoBranco: boolean
    removerSpeckle: boolean
    tamanhoSpeckle: number
    mesclarSimilar: boolean
    tolCor: number
    agruparBlocos: boolean
    tolContato: number
    modo: 'vetorizar' | 'extrair' | 'separar'
    forcarPretoBranco?: boolean
    fillMode?: 'solid' | 'gradient'
    partsMode?: 'cutout' | 'layered'
    melhorarImagem?: boolean
    imaginarFrontal?: boolean
    removerFundoPre?: boolean
  }
  provedor?: 'auto' | 'vectorizer-ai' | 'vtracer'
}

export async function POST(req: NextRequest) {
  const startTime = Date.now()
  try {
    const body: VetorizarRequest = await req.json()
    const { imageData, config, provedor = 'auto' } = body

    if (!imageData || !imageData.startsWith('data:image')) {
      return NextResponse.json({ error: 'Imagem inválida' }, { status: 400 })
    }

    // Verifica créditos do usuário
    let userId: string | null = null
    let custoCreditos = 1 // padrão: 1 crédito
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
        if (!planoAtivo) {
          // Custo varia por provedor:
          // - VTracer (grátis): 1 crédito
          // - Vectorizer.AI (pago): 3 créditos (reflete custo da API)
          custoCreditos = provedor === 'vectorizer-ai' ? 3 : 1
          if (user.credits < custoCreditos) {
            return NextResponse.json(
              {
                error: 'Créditos insuficientes',
                detalhe: `Esta vetorização custa ${custoCreditos} créditos. Você tem ${user.credits}.`,
                needsPayment: true,
                custoCreditos,
              },
              { status: 402 }
            )
          }
          await db.user.update({
            where: { id: user.id },
            data: { credits: { decrement: custoCreditos } },
          })
        }
      }
    }

    const base64Data = imageData.split(',')[1]
    let imgBuffer = Buffer.from(base64Data, 'base64')
    let custoAPI: number = 0 // em USD

    // ===== PRÉ-PROCESSAMENTO: melhorar imagem =====
    if (config.melhorarImagem) {
      try {
        const { upscaleWithRealESRGAN, isUpscaleConfigured } = await import('@/lib/external-apis/upscale')
        if (isUpscaleConfigured()) {
          const result = await upscaleWithRealESRGAN(imgBuffer, { scale: 4 })
          imgBuffer = result.buffer
          custoAPI += result.cost
        }
      } catch (e) {
        console.error('Erro no upscale:', e)
      }
    }

    // ===== PRÉ-PROCESSAMENTO: imaginar frontal =====
    if (config.imaginarFrontal) {
      try {
        const { removeBackground } = await import('@/lib/external-apis/background-removal')
        const result = await removeBackground(imgBuffer, { preferPro: true })
        imgBuffer = result.buffer
        custoAPI += result.cost
      } catch (e) {
        console.error('Erro ao imaginar frontal:', e)
      }
    }

    // ===== PRÉ-PROCESSAMENTO: remover fundo antes de vetarizar =====
    if (config.removerFundoPre) {
      try {
        const { removeBackground } = await import('@/lib/external-apis/background-removal')
        const result = await removeBackground(imgBuffer, { preferPro: true })
        imgBuffer = result.buffer
        custoAPI += result.cost
      } catch (e) {
        console.error('Erro ao remover fundo:', e)
      }
    }

    // Escolhe provedor
    let svgResult: string
    let provedorUsado: string
    const estatisticasExtras: { paths?: number; colors?: number; groups?: number } = {}

    // Determina provedor a usar
    const usarVectorizerAI =
      (provedor === 'auto' && isVectorizerAIConfigured()) ||
      provedor === 'vectorizer-ai'

    const usarVTracer =
      provedor === 'vtracer' ||
      (provedor === 'auto' && !isVectorizerAIConfigured() && isVTracerAvailable())

    if (usarVectorizerAI) {
      try {
        const result = await vectorizeWithVectorizerAI(imgBuffer, {
          colorCount: config.forcarPretoBranco ? 2 : config.maxCores,
          // Tenta production primeiro, cai para test automaticamente
          mode: 'production',
          grouping: 'stacked',
          curveHandling: 'bezier',
          shapeStacking: 'hierarchical',
          gapFill: 'small-gaps',
          palette: config.forcarPretoBranco ? 'monochrome' : 'auto',
          // Novas opções estilo SubliAI/StampLab
          fillMode: config.fillMode || 'solid',
          partsMode: config.partsMode || 'layered',
        })
        svgResult = result.svg
        provedorUsado = result.mode === 'test' ? 'vectorizer-ai (test)' : 'vectorizer-ai'
        custoAPI = result.cost * 0.10 // $0.10 por imagem produção, $0 test
        // Adiciona stats nas estatísticas
        estatisticasExtras.paths = result.stats?.paths
        estatisticasExtras.colors = result.stats?.colors
        estatisticasExtras.groups = result.stats?.groups
      } catch (e) {
        console.error('Vectorizer.AI falhou, tentando VTracer:', e)
        if (isVTracerAvailable()) {
          const result = await vectorizeWithVTracer(imgBuffer, {
            colorCount: config.forcarPretoBranco ? 2 : config.maxCores,
            colorMode: config.forcarPretoBranco ? 'binary' : 'color',
            hierarchical: 'stacked',
            mode: 'spline',
            filterSpeckle: config.tamanhoSpeckle,
          })
          svgResult = result.svg
          provedorUsado = 'vtracer-fallback'
          custoAPI = 0
        } else {
          throw e
        }
      }
    } else if (usarVTracer) {
      const result = await vectorizeWithVTracer(imgBuffer, {
        colorCount: config.forcarPretoBranco ? 2 : config.maxCores,
        colorMode: config.forcarPretoBranco ? 'binary' : 'color',
        hierarchical: 'stacked',
        mode: 'spline',
        filterSpeckle: config.tamanhoSpeckle,
      })
      svgResult = result.svg
      provedorUsado = 'vtracer'
      custoAPI = 0
    } else {
      return NextResponse.json(
        {
          error: 'Nenhum provedor de vetorização disponível',
          detalhe:
            'Configure VECTORIZER_AI_API_ID/SECRET ou instale vtracer. Veja .env.example',
        },
        { status: 500 }
      )
    }

    // Registra uso
    if (userId) {
      try {
        await db.usoCredito.create({
          data: {
            userId,
            acao: `${config.modo} (${provedorUsado})`,
            creditos: custoCreditos,
          },
        })
      } catch (e) {
        console.error('Erro ao registrar uso:', e)
      }
    }

    // Extrai info das camadas do SVG
    const { camadas, stats } = extrairCamadasDoSVG(svgResult)

    return NextResponse.json({
      svg: svgResult,
      camadas,
      estatisticas: {
        ...stats,
        ...estatisticasExtras,
        tempoMs: Date.now() - startTime,
        provedor: provedorUsado,
        custoAPI,
        creditosUsados: custoCreditos,
      },
    })
  } catch (error) {
    console.error('Erro ao vetorizar:', error)
    return NextResponse.json(
      {
        error: 'Erro ao vetorizar imagem',
        detalhe: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}

// Extrai informações das camadas do SVG gerado
function extrairCamadasDoSVG(svg: string): {
  camadas: { nome: string; cor: string; objetos: number }[]
  stats: { camadas: number; objetos: number; blocos: number }
} {
  const camadas: { nome: string; cor: string; objetos: number }[] = []
  let totalObjetos = 0

  // Procura por grupos <g> no SVG
  const gRegex = /<g[^>]*>/g
  const pathRegex = /<path[^>]*>/g

  // Se tem grupos, conta paths por grupo
  const grupos = svg.split(/<g[^>]*>/).slice(1)
  grupos.forEach((grupo, i) => {
    const paths = grupo.match(pathRegex)
    const numPaths = paths ? paths.length : 0
    if (numPaths > 0) {
      // Tenta extrair cor do primeiro path
      const fillMatch = paths[0].match(/fill="([^"]+)"/)
      const cor = fillMatch ? fillMatch[1] : '#000000'
      const nome = `Cor_${i + 1}_${nomeCorAmigavel(cor)}`
      camadas.push({ nome, cor, objetos: numPaths })
      totalObjetos += numPaths
    }
  })

  // Se não tem grupos, conta paths individuais
  if (camadas.length === 0) {
    const paths = svg.match(pathRegex)
    if (paths) {
      const corMap = new Map<string, number>()
      paths.forEach((p) => {
        const fillMatch = p.match(/fill="([^"]+)"/)
        const cor = fillMatch ? fillMatch[1] : '#000000'
        corMap.set(cor, (corMap.get(cor) || 0) + 1)
      })
      let i = 0
      corMap.forEach((count, cor) => {
        i++
        const nome = `Cor_${i}_${nomeCorAmigavel(cor)}`
        camadas.push({ nome, cor, objetos: count })
        totalObjetos += count
      })
    }
  }

  return {
    camadas,
    stats: {
      camadas: camadas.length,
      objetos: totalObjetos,
      blocos: totalObjetos,
    },
  }
}

function nomeCorAmigavel(hex: string): string {
  if (!hex.startsWith('#')) return 'cor'
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)

  if (r > 230 && g > 230 && b > 230) return 'Branco'
  if (r < 25 && g < 25 && b < 25) return 'Preto'
  if (Math.abs(r - g) < 20 && Math.abs(g - b) < 20 && Math.abs(r - b) < 20) {
    return `Cinza${r}`
  }
  if (r > g && r > b) {
    if (g > b * 1.5) return `Laranja_${r}`
    if (b > g * 1.5) return `Magenta_${r}`
    return `Vermelho_${r}`
  }
  if (g > r && g > b) {
    if (r > b * 1.5) return `Amarelo_${g}`
    return `Verde_${g}`
  }
  if (b > r && b > g) {
    if (r > g * 1.5) return `Roxo_${b}`
    return `Azul_${b}`
  }
  return `${r}x${g}x${b}`
}
