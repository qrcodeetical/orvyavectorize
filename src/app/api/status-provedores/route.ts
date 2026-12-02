import { NextResponse } from 'next/server'
import { isVectorizerAIConfigured } from '@/lib/external-apis/vectorizer-ai'
import { isVTracerAvailable } from '@/lib/external-apis/vtracer'
import { isOpenAIConfigured } from '@/lib/external-apis/openai-vision'
import { isFontDetectionConfigured } from '@/lib/external-apis/font-detection-real'
import {
  isBackgroundRemovalConfigured,
  isBackgroundGenerationConfigured,
} from '@/lib/external-apis/background-removal'
import { isUpscaleConfigured } from '@/lib/external-apis/upscale'

export const runtime = 'nodejs'

// Retorna status dos provedores externos configurados
// Mostra custos reais das APIs e margem de lucro
export async function GET() {
  // Custos em USD por imagem (modo produção)
  const custos = {
    vectorizerAI: 0.05, // plano 50k credits ($0.05/img)
    briaBackgroundRemoval: 0.018,
    briaBackgroundGen: 0.032,
    replicateUpscale: 0.006,
    openaiVision: 0.01,
    whatFontIs: 0, // grátis 200/dia
  }

  // Custo total pipeline completo em USD
  const custoPipelineUSD =
    custos.vectorizerAI +
    custos.briaBackgroundRemoval +
    custos.replicateUpscale +
    custos.openaiVision

  // Custo em R$ (cotação ~5.0)
  const custoPipelineBRL = custoPipelineUSD * 5

  // Margem 30%: preço = custo / (1 - 0.30) = custo / 0.70
  const precoMinimoBRL = custoPipelineBRL / 0.70

  // Créditos por operação (1 crédito = R$ 1,00)
  const creditosPipeline = Math.ceil(precoMinimoBRL)

  return NextResponse.json({
    provedores: {
      vectorizerAI: {
        configurado: isVectorizerAIConfigured(),
        nome: 'ORVYA VETORIZADOR',
        descricao: 'Vetorização profissional estado da arte',
        custo: `$${custos.vectorizerAI.toFixed(3)}/imagem`,
        custoBRL: `R$ ${(custos.vectorizerAI * 5).toFixed(2)}/imagem`,
      },
      upscale: {
        configurado: isUpscaleConfigured(),
        nome: 'Real-ESRGAN (Replicate)',
        descricao: 'Melhorar imagem 4x com IA',
        custo: `$${custos.replicateUpscale.toFixed(3)}/imagem`,
      },
      backgroundRemoval: {
        configurado: isBackgroundRemovalConfigured(),
        nome: 'Bria / remove.bg',
        descricao: 'Remover fundo de imagem',
        custo: `R$ ${(custos.briaBackgroundRemoval * 5).toFixed(2)}/imagem`,
      },
      backgroundGeneration: {
        configurado: isBackgroundGenerationConfigured(),
        nome: 'Bria Background Generation',
        descricao: 'Imaginar fundo separado da imagem',
        custo: `R$ ${(custos.briaBackgroundGen * 5).toFixed(2)}/imagem`,
      },
      openaiVision: {
        configurado: isOpenAIConfigured(),
        nome: 'OpenAI Vision',
        descricao: 'Análise de elementos + detecção de fonte',
        custo: `R$ ${(custos.openaiVision * 5).toFixed(2)}/imagem`,
      },
      fontDetection: {
        configurado: isFontDetectionConfigured(),
        nome: 'WhatFontIs / Mixfont / OpenAI',
        descricao: 'Detecção de fonte no próprio sistema',
        custo: 'Grátis (200/dia) ou R$ 0,05',
      },
      vtracer: {
        disponivel: isVTracerAvailable(),
        nome: 'VTracer (fallback)',
        descricao: 'Vetorização open source gratuita',
        custo: 'R$ 0,00',
      },
    },
    // Análise de custos e margem
    analise: {
      custoPipelineUSD: custoPipelineUSD,
      custoPipelineBRL: Number(custoPipelineBRL.toFixed(2)),
      margemDesejada: 30, // %
      precoMinimoBRL: Number(precoMinimoBRL.toFixed(2)),
      creditosPorPipeline: creditosPipeline,
      lucroPorImagemBRL: Number((precoMinimoBRL - custoPipelineBRL).toFixed(2)),
    },
    // Tabela de custos detalhada (para o desenvolvedor)
    tabelaCustos: {
      'Vectorizer.AI (50k credits)': {
        usd: custos.vectorizerAI,
        brl: Number((custos.vectorizerAI * 5).toFixed(2)),
      },
      'Vectorizer.AI (50 credits - mínimo)': {
        usd: 0.20,
        brl: 1.0,
      },
      'Bria - Remover fundo': {
        usd: custos.briaBackgroundRemoval,
        brl: Number((custos.briaBackgroundRemoval * 5).toFixed(2)),
      },
      'Bria - Gerar background': {
        usd: custos.briaBackgroundGen,
        brl: Number((custos.briaBackgroundGen * 5).toFixed(2)),
      },
      'Bria - Apagar elemento': {
        usd: 0.025,
        brl: 0.13,
      },
      'Real-ESRGAN (upscale 4x)': {
        usd: custos.replicateUpscale,
        brl: Number((custos.replicateUpscale * 5).toFixed(2)),
      },
      'OpenAI GPT-4o-mini': {
        usd: custos.openaiVision,
        brl: Number((custos.openaiVision * 5).toFixed(2)),
      },
      'WhatFontIs (200/dia grátis)': {
        usd: 0,
        brl: 0,
      },
    },
  })
}
