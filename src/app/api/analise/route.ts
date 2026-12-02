import { NextRequest, NextResponse } from 'next/server'
import { spawn } from 'child_process'
import { join } from 'path'

export const runtime = 'nodejs'
export const maxDuration = 30

interface AnaliseResponse {
  dimensoes: { width: number; height: number }
  coresUnicas: number
  complexidade: {
    topCorPercent: number
    top10CoresPercent: number
  }
  fundo: {
    temFundoClaro: boolean
    temFundoEscuro: boolean
    pctBranco: number
    pctPreto: number
  }
  sugestao: {
    presetId: string
    config: any
    explicacao: string
  }
}

interface AnaliseRequest {
  imageData: string
  toleranciaMescla?: number
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AnaliseRequest
    const { imageData, toleranciaMescla } = body

    if (!imageData || !imageData.startsWith('data:image')) {
      return NextResponse.json({ error: 'Imagem inválida' }, { status: 400 })
    }

    const base64Data = imageData.split(',')[1]

    const result = await runAnaliseWorker(
      { imageBase64: base64Data, toleranciaMescla: toleranciaMescla ?? 8 },
      25000
    )

    if (!result.success) {
      throw new Error(result.error || 'Erro no worker de análise')
    }

    return NextResponse.json(result.data as AnaliseResponse)
  } catch (error) {
    console.error('Erro ao analisar imagem:', error)
    return NextResponse.json(
      {
        error: 'Erro ao analisar imagem',
        detalhe: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}

function runAnaliseWorker(
  payload: { imageBase64: string; toleranciaMescla?: number },
  timeoutMs: number
): Promise<{ success: boolean; data?: any; error?: string }> {
  return new Promise((resolve) => {
    const scriptPath = join(process.cwd(), 'scripts', 'analise-worker.js')

    const child = spawn('node', [scriptPath], {
      cwd: process.cwd(),
      env: { ...process.env, NODE_OPTIONS: '' },
      stdio: ['pipe', 'pipe', 'pipe'],
    })

    let stdout = ''
    let stderr = ''
    let timeoutHandle: NodeJS.Timeout | null = null
    let resolved = false

    const finish = (result: { success: boolean; data?: any; error?: string }) => {
      if (resolved) return
      resolved = true
      if (timeoutHandle) clearTimeout(timeoutHandle)
      resolve(result)
    }

    child.stdout.on('data', (data) => {
      stdout += data.toString()
    })

    child.stderr.on('data', (data) => {
      stderr += data.toString()
    })

    child.on('error', (err) => {
      finish({ success: false, error: `Falha ao iniciar worker: ${err.message}` })
    })

    child.on('close', (code) => {
      if (code !== 0) {
        finish({ success: false, error: stderr || `Worker exit code ${code}` })
        return
      }
      try {
        const data = JSON.parse(stdout.trim())
        finish({ success: true, data })
      } catch (e) {
        finish({
          success: false,
          error: `Resposta inválida: ${stdout.substring(0, 200)}`,
        })
      }
    })

    try {
      child.stdin.write(JSON.stringify(payload))
      child.stdin.end()
    } catch (e) {
      finish({
        success: false,
        error: `Erro ao enviar dados: ${e instanceof Error ? e.message : String(e)}`,
      })
    }

    timeoutHandle = setTimeout(() => {
      try { child.kill('SIGKILL') } catch {}
      finish({ success: false, error: 'Timeout ao analisar imagem' })
    }, timeoutMs)
  })
}
