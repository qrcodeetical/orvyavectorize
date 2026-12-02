import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

// Planos calculados com MARGEM 30% sobre custo das APIs
//
// CUSTO DAS APIs POR IMAGEM (USD):
// - Vectorizer.AI: $0.05 (plano 50k credits)
// - Bria remover fundo: $0.018
// - Bria gerar background: $0.032
// - Real-ESRGAN upscale: $0.006
// - OpenAI Vision: $0.01
// - WhatFontIs: $0 (grátis 200/dia)
// TOTAL: $0.116/imagem = R$ 0.58 (cotação 5.0)
//
// MARGEM 30%: preço = custo / (1 - 0.30) = R$ 0.83
// Arredondado: R$ 1,00 por imagem = 1 crédito
//
// PLANOS (repasse para clientes):

const PLANOS = [
  {
    id: 'pacote_10',
    tipo: 'creditos',
    nome: 'Pacote 10 créditos',
    descricao: '10 imagens avulsas',
    creditos: 10,
    valorCentavos: 1000, // R$ 10,00
    valorFormatado: 'R$ 10,00',
    precoPorImagem: 'R$ 1,00',
    bonus: '',
    lucroDev: 4.20, // R$ 4,20 lucro para o dev
  },
  {
    id: 'pacote_50',
    tipo: 'creditos',
    nome: 'Pacote 50 créditos',
    descricao: '50 imagens avulsas',
    creditos: 50,
    valorCentavos: 4500, // R$ 45,00 (10% desconto)
    valorFormatado: 'R$ 45,00',
    precoPorImagem: 'R$ 0,90',
    bonus: '10% desconto',
    lucroDev: 21.00,
  },
  {
    id: 'pacote_200',
    tipo: 'creditos',
    nome: 'Pacote 200 créditos',
    descricao: '200 imagens avulsas',
    creditos: 200,
    valorCentavos: 16000, // R$ 160,00 (20% desconto)
    valorFormatado: 'R$ 160,00',
    precoPorImagem: 'R$ 0,80',
    bonus: '20% desconto',
    lucroDev: 84.00,
  },
  {
    id: 'mensal',
    tipo: 'mensal',
    nome: 'Plano Mensal',
    descricao: 'Vetorizações ilimitadas por 30 dias',
    creditos: 0, // ilimitado
    valorCentavos: 4900, // R$ 49,00/mês
    valorFormatado: 'R$ 49,00/mês',
    bonus: 'Ilimitado',
    lucroDev: 'Variável',
  },
  {
    id: 'anual',
    tipo: 'anual',
    nome: 'Plano Anual',
    descricao: 'Vetorizações ilimitadas por 365 dias',
    creditos: 0,
    valorCentavos: 39900, // R$ 399,00/ano
    valorFormatado: 'R$ 399,00/ano',
    bonus: '32% desconto',
    lucroDev: 'Variável',
  },
]

export async function GET() {
  return NextResponse.json({
    planos: PLANOS,
    // Informação de custos para o desenvolvedor
    infoCustos: {
      custoPorImagemUSD: 0.116,
      custoPorImagemBRL: 0.58,
      margemDesejada: 30,
      precoMinimoBRL: 0.83,
      lucroPorImagemBRL: 0.25,
      creditoValor: 1.00, // 1 crédito = R$ 1,00
    },
  })
}

export { PLANOS }
