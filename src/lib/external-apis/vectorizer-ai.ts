/**
 * Integração com Vectorizer.AI - estado da arte em vetorização
 * Site: https://vectorizer.ai
 *
 * Autenticação: HTTP Basic com API ID e API Secret
 * Endpoint: POST https://api.vectorizer.ai/api/v1/vectorize
 *
 * Modos:
 * - 'test': gratuito (com watermark discreta)
 * - 'preview': 0.2 créditos (PNG 4x com watermark)
 * - 'production': 1 crédito (sem watermark, alta qualidade)
 */

export interface VectorizerAIOptions {
  // Modo de vetorização
  mode?: 'test' | 'preview' | 'production'
  // Número máximo de cores (0 = automático)
  colorCount?: number
  // Tipo de paleta
  palette?: 'auto' | 'all-colors' | 'monochrome'
  // Agrupamento de paths no SVG
  grouping?: 'flat' | 'stacked' | 'none'
  // Tipo de curva
  curveHandling?: 'bezier' | 'polygonal' | 'spline'
  // Shape stacking
  shapeStacking?: 'hierarchical' | 'flat'
  // Gap filling
  gapFill?: 'no-gaps' | 'small-gaps' | 'medium-gaps' | 'large-gaps' | 'extra-large-gaps'
  // Compatibilidade SVG
  compatibility?: 'auto' | 'svg-1.0' | 'svg-1.1' | 'svg-1.2'
  // Cores chapadas (sólidas) vs com degradê
  fillMode?: 'solid' | 'gradient'
  // Partes recortadas (cutout) vs em camadas (layered)
  partsMode?: 'cutout' | 'layered'
  // Tamanho de saída
  sizing?: {
    scale?: number
    unit?: 'px' | 'mm' | 'cm' | 'in' | 'pt'
    width?: number
    height?: number
  }
}

export interface VectorizerAIResult {
  svg: string
  format: 'svg' | 'pdf' | 'eps' | 'dxf' | 'png'
  cost: number // custo em USD
  creditsUsed: number
  mode: string // modo usado (test/preview/production)
  stats?: {
    paths: number
    groups: number
    colors: number
  }
}

const VECTORIZER_AI_ENDPOINT = 'https://api.vectorizer.ai/api/v1/vectorize'

export async function vectorizeWithVectorizerAI(
  imageBuffer: Buffer,
  options: VectorizerAIOptions = {}
): Promise<VectorizerAIResult> {
  const apiId = process.env.VECTORIZER_AI_API_ID
  const apiSecret = process.env.VECTORIZER_AI_API_SECRET

  if (!apiId || !apiSecret) {
    throw new Error(
      'Vectorizer.AI não configurado. Defina VECTORIZER_AI_API_ID e VECTORIZER_AI_API_SECRET no .env'
    )
  }

  // Tenta primeiro em modo production, se falhar (402) cai para test
  const modosParaTentar: ('production' | 'test')[] =
    options.mode === 'test' ? ['test'] : ['production', 'test']

  let ultimoErro: Error | null = null

  for (const modo of modosParaTentar) {
    try {
      // Monta FormData multipart (formato exigido pela API)
      const formData = new FormData()
      formData.append('image', new Blob([imageBuffer]), 'image.png')
      formData.append('mode', modo)
      formData.append('output.format', 'svg')

      // Cores - o Vectorizer.AI decide automaticamente
      // (tentar forçar color_count causa erro 400 na API)
      // Se precisar limitar cores, fazer pós-processamento no SVG

      // Agrupamento (default: stacked para ter layers separados)
      formData.append('processing.grouping', options.grouping || 'stacked')

      // Curvas suaves (Bezier) por padrão
      formData.append('processing.curves', options.curveHandling || 'bezier')

      // Shape stacking
      formData.append('processing.shape_stacking', options.shapeStacking || 'hierarchical')

      // Gap filling
      formData.append('processing.gap_fill', options.gapFill || 'small-gaps')

      // Compatibilidade SVG
      formData.append('output.svg.compatibility', options.compatibility || 'auto')

      // Tamanho
      if (options.sizing) {
        if (options.sizing.width && options.sizing.height) {
          formData.append('output.size.width', String(options.sizing.width))
          formData.append('output.size.height', String(options.sizing.height))
          if (options.sizing.unit) {
            formData.append('output.size.unit', options.sizing.unit)
          }
        } else if (options.sizing.scale && options.sizing.scale !== 1) {
          formData.append('output.size.scale', String(options.sizing.scale))
          if (options.sizing.unit) {
            formData.append('output.size.unit', options.sizing.unit)
          }
        }
      }

      const response = await fetch(VECTORIZER_AI_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${apiId}:${apiSecret}`).toString('base64')}`,
        },
        body: formData,
      })

      if (!response.ok) {
        const errorText = await response.text()
        let errorMsg = `Vectorizer.AI erro ${response.status}`

        // Erro 402 = sem assinatura API, tenta modo test
        if (response.status === 402 && modo === 'production') {
          console.log('[Vectorizer.AI] Modo production requer assinatura, tentando modo test...')
          continue // pula para próximo modo (test)
        }

        try {
          const errorJson = JSON.parse(errorText)
          errorMsg += `: ${errorJson.error?.message || errorJson.message || errorText.substring(0, 200)}`
        } catch {
          errorMsg += `: ${errorText.substring(0, 200)}`
        }
        throw new Error(errorMsg)
      }

      // Resposta é o SVG direto
      const svg = await response.text()

      // Calcula estatísticas
      const pathCount = (svg.match(/<path/g) || []).length
      const groupCount = (svg.match(/<g/g) || []).length
      const fills = svg.match(/fill="([^"]+)"/g) || []
      const colors = new Set(
        fills.map((f) => f.match(/fill="([^"]+)"/)?.[1] || '')
      )

      // Custo baseado no modo
      const cost = modo === 'test' ? 0 : modo === 'preview' ? 0.2 : 1

      return {
        svg,
        format: 'svg',
        cost,
        creditsUsed: cost,
        mode: modo,
        stats: {
          paths: pathCount,
          groups: groupCount,
          colors: colors.size,
        },
      }
    } catch (e) {
      ultimoErro = e instanceof Error ? e : new Error(String(e))
      // Se foi erro 402 em production, continua para test
      if (e instanceof Error && e.message.includes('402') && modo === 'production') {
        continue
      }
      // Outros erros, lança
      throw e
    }
  }

  // Se chegou aqui, todos os modos falharam
  throw ultimoErro || new Error('Falha ao vetorizar com Vectorizer.AI')
}

// Verifica se a API está configurada
export function isVectorizerAIConfigured(): boolean {
  return !!(process.env.VECTORIZER_AI_API_ID && process.env.VECTORIZER_AI_API_SECRET)
}

// Verifica se tem assinatura API (production mode)
// Por padrão, assume que tem se configurado
export function hasVectorizerAISubscription(): boolean {
  return isVectorizerAIConfigured()
}
