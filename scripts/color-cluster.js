/* eslint-disable @typescript-eslint/no-require-imports */
// Clusterização de cores por distância - algoritmo compartilhado
// Mescla cores similares baseado em threshold de similaridade (porcentagem)
// Usado por analise-worker.js e vetorizar-worker.js

// Distância Euclidiana entre duas cores RGB (0-441.67)
function distanciaCor(c1, c2) {
  const dr = c1.r - c2.r
  const dg = c1.g - c2.g
  const db = c1.b - c2.b
  return Math.sqrt(dr * dr + dg * dg + db * db)
}

// Distância máxima possível entre duas cores RGB
// = sqrt(255^2 * 3) = 441.67
const DIST_MAX = Math.sqrt(255 * 255 * 3)

// Converte porcentagem (0-100) para distância aceitável
// 0% = mesma cor, 100% = qualquer cor é similar
// Usamos uma curva para que porcentagens baixas (5%) já gere mesclagem útil
function pctParaDistancia(pct) {
  // 5% → ~22 (mescla variações de anti-aliasing)
  // 10% → ~44 (mescla tons próximos)
  // 20% → ~88 (mescla famílias de cores)
  // 50% → ~220 (mescla cores distintas)
  return (pct / 100) * DIST_MAX
}

// Clusteriza cores: pega lista de cores com contagem e mescla similares
// Retorna lista de clusters com cor média ponderada e contagem total
function clusterizarCores(cores, toleranciaPct) {
  if (cores.length === 0) return []

  const threshold = pctParaDistancia(toleranciaPct)

  // Ordena por frequência (mais comum primeiro)
  const sorted = [...cores].sort((a, b) => b.count - a.count)

  const clusters = []
  const atribuido = new Array(sorted.length).fill(false)

  for (let i = 0; i < sorted.length; i++) {
    if (atribuido[i]) continue

    // Cria novo cluster com esta cor como centro
    const cluster = {
      r: sorted[i].r * sorted[i].count,
      g: sorted[i].g * sorted[i].count,
      b: sorted[i].b * sorted[i].count,
      count: sorted[i].count,
      cores: [sorted[i]],
    }
    atribuido[i] = true

    // Acha todas as cores não-atribuídas dentro do threshold
    for (let j = i + 1; j < sorted.length; j++) {
      if (atribuido[j]) continue

      // Calcula distância para a média atual do cluster
      const mediaR = cluster.r / cluster.count
      const mediaG = cluster.g / cluster.count
      const mediaB = cluster.b / cluster.count
      const dist = distanciaCor(
        { r: mediaR, g: mediaG, b: mediaB },
        { r: sorted[j].r, g: sorted[j].g, b: sorted[j].b }
      )

      if (dist <= threshold) {
        // Mescla esta cor no cluster
        cluster.r += sorted[j].r * sorted[j].count
        cluster.g += sorted[j].g * sorted[j].count
        cluster.b += sorted[j].b * sorted[j].count
        cluster.count += sorted[j].count
        cluster.cores.push(sorted[j])
        atribuido[j] = true
      }
    }

    clusters.push(cluster)
  }

  // Converte clusters para o formato final
  return clusters.map((c) => ({
    r: Math.round(c.r / c.count),
    g: Math.round(c.g / c.count),
    b: Math.round(c.b / c.count),
    count: c.count,
    numCoresOriginais: c.cores.length,
  }))
}

// Conta cores da imagem com pré-agrupamento leve (step) e depois clusteriza
// por distância para obter contagem visual real
async function contarCoresVisual(buffer, toleranciaPct = 5) {
  const sharp = require('sharp')

  // Redimensiona para análise rápida
  const { data } = await sharp(buffer, { failOn: 'none' })
    .ensureAlpha()
    .resize(150, 150, { fit: 'inside' })
    .raw()
    .toBuffer({ resolveWithObject: true })

  // Passo 1: conta cores com step leve (reduz variações mínimas)
  const corMap = new Map()
  const step = 4 // step leve só para reduzir variações de 1-3 pixels

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]
    if (a < 128) continue
    const r = Math.floor(data[i] / step) * step
    const g = Math.floor(data[i + 1] / step) * step
    const b = Math.floor(data[i + 2] / step) * step
    const key = `${r}_${g}_${b}`
    const existing = corMap.get(key) || { r: 0, g: 0, b: 0, count: 0 }
    existing.r += data[i]
    existing.g += data[i + 1]
    existing.b += data[i + 2]
    existing.count += 1
    corMap.set(key, existing)
  }

  // Converte para array com média ponderada
  const cores = Array.from(corMap.values()).map((c) => ({
    r: Math.round(c.r / c.count),
    g: Math.round(c.g / c.count),
    b: Math.round(c.b / c.count),
    count: c.count,
  }))

  // Passo 2: clusteriza por distância
  const clusters = clusterizarCores(cores, toleranciaPct)

  return {
    totalPixels: data.length / 4,
    coresPreCluster: cores.length,
    clusters,
    coresUnicas: clusters.length,
  }
}

module.exports = {
  distanciaCor,
  pctParaDistancia,
  clusterizarCores,
  contarCoresVisual,
  DIST_MAX,
}
