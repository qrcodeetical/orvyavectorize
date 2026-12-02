/* eslint-disable @typescript-eslint/no-require-imports */
// Analisa imagem e retorna: contagem de cores, dimensões, complexidade,
// e sugestão de configuração ideal
// Usa clusterização por distância para contar cores VISUAIS reais
const sharp = require('sharp')
const fs = require('fs')
const { contarCoresVisual, clusterizarCores } = require('./color-cluster')

async function main() {
  const chunks = []
  for await (const chunk of process.stdin) {
    chunks.push(chunk)
  }
  const input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  const { imageBase64, toleranciaMescla = 8 } = input

  const imgBuffer = Buffer.from(imageBase64, 'base64')
  const meta = await sharp(imgBuffer).metadata()
  const width = meta.width || 0
  const height = meta.height || 0

  // Conta cores usando clusterização por distância
  // toleranciaMescla = 8% (default) — mescla cores com até 8% de diferença
  const resultadoCores = await contarCoresVisual(imgBuffer, toleranciaMescla)

  const coresUnicas = resultadoCores.coresUnicas
  const totalPixels = resultadoCores.totalPixels

  // Distribuição dos clusters
  const distribuicao = resultadoCores.clusters
    .map((c) => c.count)
    .sort((a, b) => b - a)
  const topCorPercent = distribuicao[0]
    ? (distribuicao[0] / totalPixels) * 100
    : 0
  const top10CoresPercent =
    distribuicao.slice(0, 10).reduce((s, v) => s + v, 0) / totalPixels * 100

  // Detecta fundo
  let fundoBranco = 0
  let fundoPreto = 0
  const { data } = await sharp(imgBuffer, { failOn: 'none' })
    .ensureAlpha()
    .resize(150, 150, { fit: 'inside' })
    .raw()
    .toBuffer({ resolveWithObject: true })

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]
    if (a < 128) continue
    const r = data[i], g = data[i + 1], b = data[i + 2]
    if (r > 230 && g > 230 && b > 230) fundoBranco++
    if (r < 25 && g < 25 && b < 25) fundoPreto++
  }
  const pctBranco = (fundoBranco / (data.length / 4)) * 100
  const pctPreto = (fundoPreto / (data.length / 4)) * 100
  const temFundoClaro = pctBranco > 40
  const temFundoEscuro = pctPreto > 40

  // Sugestão de configuração baseada nas características
  let presetSugerido = 'ilustracao'
  let configSugerida = {
    suavidade: 45,
    detalhe: 55,
    maxCores: 32,
    removerFundo: temFundoClaro || temFundoEscuro,
    corFundoBranco: temFundoClaro,
    removerSpeckle: true,
    tamanhoSpeckle: 4,
    mesclarSimilar: true,
    tolCor: 0.08, // 8% — alinhado com toleranciaMescla
    agruparBlocos: true,
    tolContato: 1.5,
  }

  // Lógica de sugestão ajustada com coresUnicas VISUAIS:
  // - Poucas cores (<=12) → logo
  // - Muitas cores (>50) → pintura
  // - Média (12-50) → ilustração IA
  // - Imagem pequena (<500px) → tag roupas

  if (coresUnicas <= 12 && topCorPercent > 30) {
    presetSugerido = 'logo'
    configSugerida = {
      suavidade: 25, detalhe: 75, maxCores: Math.max(4, coresUnicas),
      removerFundo: temFundoClaro || temFundoEscuro,
      corFundoBranco: temFundoClaro,
      removerSpeckle: true, tamanhoSpeckle: 6,
      mesclarSimilar: true, tolCor: 0.08,
      agruparBlocos: true, tolContato: 1.0,
    }
  } else if (coresUnicas > 50 && top10CoresPercent < 60) {
    presetSugerido = 'pintura'
    configSugerida = {
      suavidade: 65, detalhe: 45, maxCores: Math.min(96, Math.max(32, coresUnicas)),
      removerFundo: false, corFundoBranco: temFundoClaro,
      removerSpeckle: false, tamanhoSpeckle: 2,
      mesclarSimilar: true, tolCor: 0.08,
      agruparBlocos: true, tolContato: 2.0,
    }
  } else if (width < 500 || height < 500) {
    presetSugerido = 'tag'
    configSugerida = {
      suavidade: 35, detalhe: 65, maxCores: Math.min(16, Math.max(8, coresUnicas)),
      removerFundo: temFundoClaro || temFundoEscuro,
      corFundoBranco: temFundoClaro,
      removerSpeckle: true, tamanhoSpeckle: 5,
      mesclarSimilar: true, tolCor: 0.08,
      agruparBlocos: true, tolContato: 1.0,
    }
  } else {
    // ilustracao IA - ajusta maxCores baseado em coresUnicas visuais
    configSugerida.maxCores = Math.min(48, Math.max(12, coresUnicas + 2))
  }

  // Gera explicação da sugestão
  let explicacao = ''
  if (presetSugerido === 'logo') {
    explicacao = `Detectamos ${coresUnicas} cores principais (após mesclar tons similares). Sugerimos o preset Logo para preservar bordas vivas.`
  } else if (presetSugerido === 'pintura') {
    explicacao = `Detectamos ${coresUnicas} cores principais com distribuição complexa. Sugerimos o preset Pintura para preservar gradientes.`
  } else if (presetSugerido === 'tag') {
    explicacao = `Imagem ${width}×${height}px. Sugerimos o preset Tag Roupas para impressão.`
  } else {
    explicacao = `Detectamos ${coresUnicas} cores principais (após mesclar tons similares). Sugerimos ${configSugerida.maxCores} cores máximas para capturar todos os tons.`
  }

  if (temFundoClaro) {
    explicacao += ' Fundo branco detectado — ativar "Remover fundo".'
  } else if (temFundoEscuro) {
    explicacao += ' Fundo preto detectado — ativar "Remover fundo".'
  }

  // Top 8 cores (para preview na UI)
  const topCores = resultadoCores.clusters
    .slice(0, 8)
    .map((c) => ({
      r: c.r, g: c.g, b: c.b,
      hex: '#' + [c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, '0')).join(''),
      percent: Number(((c.count / totalPixels) * 100).toFixed(1)),
    }))

  console.log(JSON.stringify({
    dimensoes: { width, height },
    coresUnicas,
    coresBrutas: resultadoCores.coresPreCluster,
    complexidade: {
      topCorPercent: Number(topCorPercent.toFixed(1)),
      top10CoresPercent: Number(top10CoresPercent.toFixed(1)),
    },
    fundo: {
      temFundoClaro,
      temFundoEscuro,
      pctBranco: Number(pctBranco.toFixed(1)),
      pctPreto: Number(pctPreto.toFixed(1)),
    },
    topCores,
    sugestao: {
      presetId: presetSugerido,
      config: configSugerida,
      explicacao,
    },
  }))
}

main().catch((e) => {
  console.error('ERRO:', e.message)
  console.error(e.stack)
  process.exit(1)
})
