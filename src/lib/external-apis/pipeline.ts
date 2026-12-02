/**
 * PIPELINE COMPLETO DE EXTRAÇÃO E VETORIZAÇÃO
 *
 * Fluxo (estilo SubliAI/StampLab):
 * 1. MELHORAR imagem (upscale IA - Real-ESRGAN)
 * 2. LER imagem (OpenAI Vision - identificar elementos: frente, costas, manga, logo)
 * 3. REMOVER fundo (Bria/remove.bg)
 * 4. VETORIZAR (Vectorizer.AI ou VTracer fallback)
 * 5. SEPARAR elementos (cada um vira SVG individual)
 *
 * Custo total aproximado: $0.05-0.15 por imagem
 * Cobrança para cliente: 5 créditos
 */

import { upscaleWithRealESRGAN, upscaleLocalFallback, isUpscaleConfigured } from './upscale'
import { analyzeWithOpenAIVision, isOpenAIConfigured } from './openai-vision'
import { removeBackground, isBackgroundRemovalConfigured } from './background-removal'
import { vectorizeWithVectorizerAI, isVectorizerAIConfigured } from './vectorizer-ai'
import { vectorizeWithVTracer } from './vtracer'

export interface PipelineStep {
  name: string
  status: 'pending' | 'running' | 'done' | 'skipped' | 'error'
  message?: string
  cost?: number
  durationMs?: number
}

export interface PipelineOptions {
  // Etapas habilitadas
  upscale: boolean
  analyze: boolean
  removeBackground: boolean
  vectorize: boolean
  // Configurações
  upscaleScale?: number
  fundoBranco?: boolean
  maxCores?: number
  forcarPretoBranco?: boolean
  // Callback para progresso
  onProgress?: (step: PipelineStep) => void
}

export interface PipelineResult {
  // Imagem melhorada (após upscale)
  enhancedImage?: Buffer
  // Análise (elementos identificados)
  analysis?: any
  // Imagem sem fundo
  noBackgroundImage?: Buffer
  // SVG final (combinado)
  svg: string
  // SVGs separados por elemento
  elementos: {
    nome: string
    tipo: 'frente' | 'costas' | 'manga' | 'logo' | 'texto' | 'geral'
    svg: string
    cor?: string
  }[]
  // Estatísticas
  steps: PipelineStep[]
  custoTotal: number
  duracaoTotalMs: number
  provedores: {
    upscale?: string
    analysis?: string
    backgroundRemoval?: string
    vectorize?: string
  }
}

export async function executePipeline(
  imageBuffer: Buffer,
  options: PipelineOptions
): Promise<PipelineResult> {
  const steps: PipelineStep[] = []
  let custoTotal = 0
  const startTime = Date.now()
  let currentBuffer = imageBuffer

  const provedores: PipelineResult['provedores'] = {}

  // ====== ETAPA 1: UPSCALE ======
  if (options.upscale) {
    const step: PipelineStep = { name: 'Melhorar imagem', status: 'running' }
    steps.push(step)
    options.onProgress?.(step)

    try {
      const stepStart = Date.now()
      let result
      if (isUpscaleConfigured()) {
        result = await upscaleWithRealESRGAN(currentBuffer, {
          scale: options.upscaleScale || 2,
        })
        provedores.upscale = 'Real-ESRGAN (Replicate)'
      } else {
        result = await upscaleLocalFallback(currentBuffer, options.upscaleScale || 2)
        provedores.upscale = 'Local (sharp lanczos3)'
      }
      currentBuffer = result.buffer
      custoTotal += result.cost
      step.status = 'done'
      step.cost = result.cost
      step.durationMs = Date.now() - stepStart
      step.message = `${result.width}×${result.height}px (${result.scale}x)`
    } catch (e: any) {
      step.status = 'error'
      step.message = e.message
      // Continua com imagem original
    }
    options.onProgress?.(step)
  }

  // ====== ETAPA 2: ANÁLISE ======
  if (options.analyze) {
    const step: PipelineStep = { name: 'Analisar elementos', status: 'running' }
    steps.push(step)
    options.onProgress?.(step)

    try {
      const stepStart = Date.now()
      const base64 = currentBuffer.toString('base64')
      const analysis = await analyzeWithOpenAIVision(base64)
      provedores.analysis = 'OpenAI GPT-4o-mini'
      custoTotal += 0.01
      step.status = 'done'
      step.cost = 0.01
      step.durationMs = Date.now() - stepStart
      step.message = `${analysis.elements?.length || 0} elementos identificados`
      // Guarda análise para usar depois
      ;(steps as any).analysis = analysis
    } catch (e: any) {
      step.status = 'skipped'
      step.message = 'OpenAI não configurado'
    }
    options.onProgress?.(step)
  }

  // ====== ETAPA 3: REMOVER FUNDO ======
  if (options.removeBackground) {
    const step: PipelineStep = { name: 'Remover fundo', status: 'running' }
    steps.push(step)
    options.onProgress?.(step)

    try {
      const stepStart = Date.now()
      const result = await removeBackground(currentBuffer, {
        fundoBranco: options.fundoBranco,
        preferPro: true,
      })
      currentBuffer = result.buffer
      custoTotal += result.cost
      provedores.backgroundRemoval = result.provider
      step.status = 'done'
      step.cost = result.cost
      step.durationMs = Date.now() - stepStart
      step.message = `Via ${result.provider}`
    } catch (e: any) {
      step.status = 'error'
      step.message = e.message
    }
    options.onProgress?.(step)
  }

  // ====== ETAPA 4: VETORIZAR ======
  if (options.vectorize) {
    const step: PipelineStep = { name: 'Vetorizar', status: 'running' }
    steps.push(step)
    options.onProgress?.(step)

    try {
      const stepStart = Date.now()
      let svgResult
      if (isVectorizerAIConfigured()) {
        svgResult = (await vectorizeWithVectorizerAI(currentBuffer, {
          colorCount: options.forcarPretoBranco ? 2 : options.maxCores,
          mode: 'production',
          palette: options.forcarPretoBranco ? 'monochrome' : 'auto',
        })).svg
        provedores.vectorize = 'Vectorizer.AI'
        custoTotal += 0.10
        step.cost = 0.10
      } else {
        const result = await vectorizeWithVTracer(currentBuffer, {
          colorCount: options.forcarPretoBranco ? 2 : options.maxCores,
          colorMode: options.forcarPretoBranco ? 'binary' : 'color',
        })
        svgResult = result.svg
        provedores.vectorize = 'VTracer (fallback)'
      }
      step.status = 'done'
      step.durationMs = Date.now() - stepStart
      step.message = `Via ${provedores.vectorize}`

      // Separa elementos do SVG (cada cor/grupo vira um elemento)
      const elementos = separarElementosSVG(svgResult)

      return {
        enhancedImage: options.upscale ? currentBuffer : undefined,
        noBackgroundImage: options.removeBackground ? currentBuffer : undefined,
        svg: svgResult,
        elementos,
        steps,
        custoTotal,
        duracaoTotalMs: Date.now() - startTime,
        provedores,
      }
    } catch (e: any) {
      const step = steps[steps.length - 1]
      step.status = 'error'
      step.message = e.message
      throw e
    }
  }

  // Se não vetorizou, retorna sem SVG
  return {
    svg: '',
    elementos: [],
    steps,
    custoTotal,
    duracaoTotalMs: Date.now() - startTime,
    provedores,
  }
}

// Separa um SVG em múltiplos SVGs (um por cor/grupo)
function separarElementosSVG(svg: string): {
  nome: string
  tipo: 'frente' | 'costas' | 'manga' | 'logo' | 'texto' | 'geral'
  svg: string
  cor?: string
}[] {
  const elementos: any[] = []

  // Extrai viewBox e dimensões do SVG original
  const viewBoxMatch = svg.match(/viewBox="([^"]+)"/)
  const widthMatch = svg.match(/width="([^"]+)"/)
  const heightMatch = svg.match(/height="([^"]+)"/)
  const viewBox = viewBoxMatch ? viewBoxMatch[1] : '0 0 1000 1000'
  const width = widthMatch ? widthMatch[1] : '1000'
  const height = heightMatch ? heightMatch[1] : '1000'

  // Procura grupos <g> no SVG (cada grupo é um elemento)
  const groupRegex = /<g[^>]*>([\s\S]*?)<\/g>/g
  const groups = [...svg.matchAll(groupRegex)]

  if (groups.length > 0) {
    // Tem grupos - cada grupo é um elemento
    groups.forEach((group, i) => {
      const content = group[1]
      const paths = content.match(/<path[^>]*>/g)
      if (paths && paths.length > 0) {
        // Extrai cor do primeiro path
        const fillMatch = paths[0].match(/fill="([^"]+)"/)
        const cor = fillMatch ? fillMatch[1] : '#000000'
        const nomeCor = nomeCorAmigavel(cor)

        const svgElement = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">
  <g>${content}</g>
</svg>`

        elementos.push({
          nome: `Elemento_${i + 1}_${nomeCor}`,
          tipo: 'geral',
          svg: svgElement,
          cor,
        })
      }
    })
  } else {
    // Não tem grupos - separa por cor
    const pathRegex = /<path[^>]*d="([^"]+)"[^>]*>/g
    const paths = [...svg.matchAll(pathRegex)]

    const corMap = new Map<string, string[]>()

    paths.forEach((p) => {
      const fullMatch = p[0]
      const d = p[1]
      const fillMatch = fullMatch.match(/fill="([^"]+)"/)
      const cor = fillMatch ? fillMatch[1] : '#000000'

      if (!corMap.has(cor)) corMap.set(cor, [])
      corMap.get(cor)!.push(`<path d="${d}" fill="${cor}" />`)
    })

    let i = 0
    corMap.forEach((paths, cor) => {
      i++
      const nomeCor = nomeCorAmigavel(cor)
      const svgElement = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">
  ${paths.join('\n  ')}
</svg>`

      elementos.push({
        nome: `Cor_${i}_${nomeCor}`,
        tipo: 'geral',
        svg: svgElement,
        cor,
      })
    })
  }

  return elementos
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
