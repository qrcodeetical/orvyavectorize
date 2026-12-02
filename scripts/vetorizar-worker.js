/* eslint-disable @typescript-eslint/no-require-imports */
// Script standalone para vetorização - roda num processo Node separado
// para evitar problemas de instanceof do Turbopack com o potrace
// Recebe payload via stdin (não argv) para suportar imagens grandes
const sharp = require('sharp')
const potrace = require('potrace')
const fs = require('fs')
const path = require('path')
const { clusterizarCores, pctParaDistancia, distanciaCor } = require('./color-cluster')

async function main() {
  // Lê todo o stdin
  const chunks = []
  for await (const chunk of process.stdin) {
    chunks.push(chunk)
  }
  const inputStr = Buffer.concat(chunks).toString('utf8')
  const input = JSON.parse(inputStr)
  const { imageBase64, config, outputDir } = input

  // Salva imagem original
  const imgBuffer = Buffer.from(imageBase64, 'base64')
  const originalPath = path.join(outputDir, 'original.png')
  fs.writeFileSync(originalPath, imgBuffer)

  // Pré-processa: remover fundo
  let processedBuffer = imgBuffer
  if (config.removerFundo) {
    // Detecta se a imagem tem canal alpha com transparência significativa
    const { data } = await sharp(imgBuffer, { failOn: 'none' })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    let transparentPixels = 0
    let totalPixels = data.length / 4
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 128) transparentPixels++
    }
    const hasTransparency = transparentPixels / totalPixels > 0.05 // >5% transparente

    if (hasTransparency) {
      // Imagem já tem fundo transparente — não remover branco (seria remover parte do logo)
      console.log('[Vetorizar] Imagem tem transparência, pulando remoção de fundo')
    } else {
      processedBuffer = await removerFundo(processedBuffer, config.corFundoBranco)
    }
  }

  // Modo extrair
  let cfg = { ...config }
  if (config.modo === 'extrair') {
    cfg.removerFundo = true
    cfg.tamanhoSpeckle = Math.max(config.tamanhoSpeckle, 8)
    cfg.maxCores = Math.min(config.maxCores, 16)
  }

  // Modo Preto e Branco: força 2 cores (preto + branco)
  if (config.forcarPretoBranco) {
    cfg.maxCores = 2
    cfg.mesclarSimilar = true
    cfg.tolCor = 0.5 // 50% — mescla TUDO em 2 cores
    cfg.removerSpeckle = true
    cfg.tamanhoSpeckle = Math.max(cfg.tamanhoSpeckle, 6)
  }

  // Quantiza a imagem inteira para a paleta (cada pixel = exatamente 1 cor)
  // Isso elimina o problema de camadas sobrepostas
  const { paleta, imagemQuantizada } = await quantizarImagem(
    processedBuffer,
    cfg.maxCores,
    cfg.tolCor,
    cfg.mesclarSimilar
  )

  // Vetoriza cada cor usando a imagem quantizada (sem overlap)
  const camadas = []
  let corIndex = 0
  for (const cor of paleta) {
    corIndex++
    // Cria máscara binária: branco onde o pixel É exatamente essa cor, preto caso contrário
    const mascara = await criarMascaraCorExata(imagemQuantizada, cor)
    const mascaraPath = path.join(outputDir, `mask-${corIndex}.png`)
    fs.writeFileSync(mascaraPath, mascara)

    const svg = await new Promise((resolve, reject) => {
      const p = new potrace.Potrace({
        threshold: 128,
        turdSize: cfg.tamanhoSpeckle,
        alphaMax: cfg.suavidade / 100,
        optCurve: true,
        optTolerance: Math.max(0.05, (100 - cfg.detalhe) / 200),
      })
      p.loadImage(mascaraPath, (err) => {
        if (err) reject(err)
        else resolve(p.getSVG())
      })
    })

    const pathMatches = [...svg.matchAll(/d="([^"]+)"/g)]
    const paths = pathMatches.map((m) => m[1])
    if (paths.length > 0) {
      camadas.push({ cor, paths })
    }
  }

  // Pega dimensões
  const meta = await sharp(imgBuffer).metadata()
  const width = meta.width || 1000
  const height = meta.height || 1000

  // Constrói SVG final com layers nomeadas
  let totalObjetos = 0
  let totalBlocos = 0
  const camadasResultado = []
  let grupoIndex = 0
  const layersXml = camadas
    .map((camada) => {
      grupoIndex++
      const blocos = cfg.agruparBlocos
        ? agruparBlocosUnionFind(camada.paths, cfg.tolContato)
        : camada.paths.length
      const nome = `Cor_${grupoIndex}_${nomeCorAmigavel(camada.cor)}`
      camadasResultado.push({ nome, cor: camada.cor, objetos: camada.paths.length })
      totalObjetos += camada.paths.length
      totalBlocos += blocos
      const pathsXml = camada.paths
        .map((d) => `    <path fill="${camada.cor}" d="${d}" />`)
        .join('\n')
      return `  <g id="${nome}" inkscape:label="${nome}" inkscape:groupmode="layer">\n${pathsXml}\n  </g>`
    })
    .join('\n')

  const svgFinal = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
${layersXml}
</svg>`

  // Output: JSON no stdout
  console.log(JSON.stringify({
    svg: svgFinal,
    camadas: camadasResultado,
    estatisticas: {
      camadas: camadasResultado.length,
      objetos: totalObjetos,
      blocos: totalBlocos,
    },
  }))
}

// ====== Funções auxiliares (mesmas do route.ts) ======

async function removerFundo(buffer, branco) {
  const targetColor = branco ? { r: 255, g: 255, b: 255 } : { r: 0, g: 0, b: 0 }
  const { data, info } = await sharp(buffer, { failOn: 'none' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const threshold = 30
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const diff = Math.abs(r - targetColor.r) + Math.abs(g - targetColor.g) + Math.abs(b - targetColor.b)
    if (diff < threshold * 3) {
      data[i + 3] = 0
    }
  }

  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .toBuffer()
}

// Quantiza a imagem usando clusterização por distância:
// 1. Conta cores com step leve
// 2. Clusteriza por distância (mescla tons similares)
// 3. Atribui cada pixel à cor do cluster mais próximo
// Cada pixel fica com exatamente 1 cor da paleta clusterizada.
async function quantizarImagem(buffer, maxCores, tolCor, mesclarSimilar) {
  const { data, info } = await sharp(buffer, { failOn: 'none' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  // Passo 1: conta cores com step leve (reduz variações mínimas)
  const corMap = new Map()
  const step = 4 // step leve só para reduzir variações de 1-3 pixels

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]
    if (a < 128) continue // pula transparente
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

  // Passo 2: clusteriza por distância (se mesclarSimilar ativo)
  // toleranciaPct derivada de tolCor (0-1) → multiplica por 100
  // tolCor=0.08 → 8% → mescla cores com até 8% de diferença
  let paletaClusters
  if (mesclarSimilar) {
    const toleranciaPct = Math.max(1, Math.min(50, tolCor * 100))
    paletaClusters = clusterizarCores(cores, toleranciaPct)
  } else {
    paletaClusters = cores.map((c) => ({
      r: c.r, g: c.g, b: c.b, count: c.count, numCoresOriginais: 1,
    }))
  }

  // Passo 3: pega as N cores mais frequentes (limita a maxCores)
  const paleta = paletaClusters
    .sort((a, b) => b.count - a.count)
    .slice(0, maxCores)
    .map((c) => rgbToHex(c.r, c.g, c.b))

  // Passo 4: quantiza a imagem — cada pixel vira a cor da paleta MAIS PRÓXIMA
  const paletaRgb = paleta.map(hexToRgb)
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]
    if (a < 128) continue // mantém transparente

    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]

    // Acha a cor mais próxima na paleta (distância Euclidiana)
    let melhorIdx = 0
    let melhorDist = Infinity
    for (let j = 0; j < paletaRgb.length; j++) {
      const p = paletaRgb[j]
      const dr = r - p.r
      const dg = g - p.g
      const db = b - p.b
      const dist = dr * dr + dg * dg + db * db
      if (dist < melhorDist) {
        melhorDist = dist
        melhorIdx = j
      }
    }

    // Substitui o pixel pela cor da paleta
    const p = paletaRgb[melhorIdx]
    data[i] = p.r
    data[i + 1] = p.g
    data[i + 2] = p.b
  }

  // Converte para Buffer PNG (para passar ao sharp novamente)
  const imagemQuantizada = await sharp(data, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .png()
    .toBuffer()

  return { paleta, imagemQuantizada }
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((v) => Math.min(255, Math.max(0, v)).toString(16).padStart(2, '0')).join('')
}

function hexToRgb(hex) {
  let h = hex.replace('#', '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  return {
    r: parseInt(h.slice(0, 2), 16) || 0,
    g: parseInt(h.slice(2, 4), 16) || 0,
    b: parseInt(h.slice(4, 6), 16) || 0,
  }
}

// Cria máscara binária exata para o potrace.
// IMPORTANTE: o potrace traça áreas PRETAS da imagem.
// Por isso, colocamos PRETO onde o pixel É a cor alvo (a forma que queremos vetarizar)
// e BRANCO no resto (fundo).
// Transparente também vira branco (não traca).
async function criarMascaraCorExata(imagemQuantizadaBuffer, corAlvo) {
  const target = hexToRgb(corAlvo)

  const { data, info } = await sharp(imagemQuantizadaBuffer, { failOn: 'none' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]
    if (a < 128) {
      // Pixel transparente → branco na máscara (não traca)
      data[i] = 255
      data[i + 1] = 255
      data[i + 2] = 255
      continue
    }
    // Comparação exata (sem tolerância) — cada pixel já foi atribuído a uma única cor
    if (data[i] === target.r && data[i + 1] === target.g && data[i + 2] === target.b) {
      // É a cor alvo → PRETO (potrace vai traca esta área)
      data[i] = 0
      data[i + 1] = 0
      data[i + 2] = 0
    } else {
      // Não é a cor → BRANCO (potrace ignora)
      data[i] = 255
      data[i + 1] = 255
      data[i + 2] = 255
    }
  }

  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .flatten({ background: '#ffffff' })
    .greyscale()
    .png()
    .toBuffer()
}

function nomeCorAmigavel(hex) {
  const { r, g, b } = hexToRgb(hex)
  if (r > 230 && g > 230 && b > 230) return 'Branco'
  if (r < 25 && g < 25 && b < 25) return 'Preto'
  if (Math.abs(r - g) < 20 && Math.abs(g - b) < 20 && Math.abs(r - b) < 20) return `Cinza${r}`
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

function calcularBBox(d) {
  const coords = d.match(/-?\d+\.?\d*/g)
  if (!coords || coords.length < 2) return { x: 0, y: 0, w: 0, h: 0 }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (let i = 0; i < coords.length; i += 2) {
    const x = parseFloat(coords[i])
    const y = parseFloat(coords[i + 1])
    if (!isNaN(x) && !isNaN(y)) {
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}

function agruparBlocosUnionFind(paths, tolContato) {
  const n = paths.length
  if (n === 0) return 0
  const parent = Array.from({ length: n }, (_, i) => i)
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]]
      x = parent[x]
    }
    return x
  }
  const union = (a, b) => {
    const ra = find(a), rb = find(b)
    if (ra !== rb) parent[ra] = rb
  }
  const bboxes = paths.map(calcularBBox)
  for (let i = 0; i < n - 1; i++) {
    for (let j = i + 1; j < n; j++) {
      if (bboxSeTocam(bboxes[i], bboxes[j], tolContato)) union(i, j)
    }
  }
  const raizes = new Set()
  for (let i = 0; i < n; i++) raizes.add(find(i))
  return raizes.size
}

function bboxSeTocam(a, b, tol) {
  if (a.x - tol > b.x + b.w) return false
  if (b.x - tol > a.x + a.w) return false
  if (a.y - tol > b.y + b.h) return false
  if (b.y - tol > a.y + a.h) return false
  return true
}

main().catch((e) => {
  console.error('ERRO:', e.message)
  console.error(e.stack)
  process.exit(1)
})
