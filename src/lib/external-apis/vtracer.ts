/**
 * Fallback de vetorização usando o worker existente (potrace + sharp)
 * Usado quando Vectorizer.AI não está configurado e VTracer não está disponível.
 *
 * Este é o mesmo algoritmo do scripts/vetorizar-worker.js
 * Qualidade inferior ao Vectorizer.AI mas funciona sem dependências externas.
 */

import { spawn } from 'child_process'
import { writeFile, mkdir, rm } from 'fs/promises'
import { join } from 'path'
import { tmpdir } from 'os'
import { randomUUID } from 'crypto'

export interface VTracerOptions {
  colorCount?: number
  colorMode?: 'color' | 'binary'
  filterSpeckle?: number
  [key: string]: any
}

export interface VTracerResult {
  svg: string
  format: 'svg'
  cost: 0
}

// Usa o worker existente (vetorizar-worker.js) como fallback
export async function vectorizeWithVTracer(
  imageBuffer: Buffer,
  options: VTracerOptions = {}
): Promise<VTracerResult> {
  const workDir = join(tmpdir(), `fallback-${randomUUID()}`)
  await mkdir(workDir, { recursive: true })

  try {
    const result = await new Promise<{ success: boolean; data?: any; error?: string }>(
      (resolve) => {
        const scriptPath = join(process.cwd(), 'scripts', 'vetorizar-worker.js')
        const child = spawn('node', [scriptPath], {
          cwd: process.cwd(),
          env: { ...process.env, NODE_OPTIONS: '' },
          stdio: ['pipe', 'pipe', 'pipe'],
        })

        let stdout = ''
        let stderr = ''
        let resolved = false

        const finish = (r: any) => {
          if (resolved) return
          resolved = true
          resolve(r)
        }

        child.stdout.on('data', (d) => (stdout += d.toString()))
        child.stderr.on('data', (d) => (stderr += d.toString()))
        child.on('error', (err) =>
          finish({ success: false, error: err.message })
        )
        child.on('close', (code) => {
          if (code !== 0) {
            finish({ success: false, error: stderr })
            return
          }
          try {
            const data = JSON.parse(stdout.trim())
            finish({ success: true, data })
          } catch (e) {
            finish({ success: false, error: 'Resposta inválida' })
          }
        })

        const payload = {
          imageBase64: imageBuffer.toString('base64'),
          config: {
            suavidade: 45,
            detalhe: 55,
            maxCores: options.colorCount || 32,
            removerFundo: false,
            corFundoBranco: true,
            removerSpeckle: true,
            tamanhoSpeckle: options.filterSpeckle || 4,
            mesclarSimilar: true,
            tolCor: 0.15,
            agruparBlocos: true,
            tolContato: 1.5,
            modo: 'vetorizar',
            forcarPretoBranco: options.colorMode === 'binary',
          },
          outputDir: workDir,
        }

        try {
          child.stdin.write(JSON.stringify(payload))
          child.stdin.end()
        } catch (e) {
          finish({ success: false, error: String(e) })
        }
      }
    )

    if (!result.success) {
      throw new Error(result.error || 'Erro no fallback')
    }

    return {
      svg: result.data.svg,
      format: 'svg',
      cost: 0,
    }
  } finally {
    try {
      await rm(workDir, { recursive: true, force: true })
    } catch {}
  }
}

// Sempre disponível (usa o worker existente)
export function isVTracerAvailable(): boolean {
  return true
}
