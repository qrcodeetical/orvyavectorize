import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'
import { isOpenAIConfigured } from '@/lib/external-apis/openai-vision'

export const runtime = 'nodejs'
export const maxDuration = 60

interface ElementoIdentificado {
  id: number
  nome: string
  tipo: 'frente' | 'costas' | 'manga_esquerda' | 'manga_direita' | 'fundo' | 'logo' | 'texto' | 'numero' | 'patrocinio'
  categoria: string
  descricao: string
  selecionado: boolean
}

export async function POST(req: NextRequest) {
  try {
    const { imageData } = await req.json()

    if (!imageData || !imageData.startsWith('data:image')) {
      return NextResponse.json({ error: 'Imagem inválida' }, { status: 400 })
    }

    // Verifica créditos (identificação é grátis - só cobra na extração)
    const cookieStore = await cookies()
    const session = cookieStore.get('vetorizar_session')?.value
    let userId: string | null = null
    if (session) {
      const id = session.split(':')[0]
      const user = await db.user.findUnique({ where: { id } })
      if (user) userId = user.id
    }

    // Se OpenAI não configurado, retorna elementos genéricos baseados em cor
    if (!isOpenAIConfigured()) {
      return NextResponse.json({
        elementos: gerarElementosGenericos(),
        source: 'local',
        mensagem: 'Análise básica (OpenAI não configurado). Configure OPENAI_API_KEY para análise completa.',
      })
    }

    // Análise com OpenAI Vision
    const base64Data = imageData.split(',')[1]
    const apiKey = process.env.OPENAI_API_KEY!

    const prompt = `Analise esta imagem de uma peça de roupa (camiseta, uniforme, etc) e identifique TODOS os elementos visíveis que podem ser extraídos separadamente.

Retorne JSON:
{
  "elementos": [
    {
      "id": 1,
      "nome": "Nome descritivo do elemento",
      "tipo": "frente|costas|manga_esquerda|manga_direita|fundo|logo|texto|numero|patrocinio",
      "categoria": "FRENTE|COSTAS|MANGA ESQUERDA|MANGA DIREITA|FUNDO",
      "descricao": "Descrição detalhada do que é",
      "selecionado": true
    }
  ]
}

Regras:
- Identifique TODOS os elementos: logos, escudos, números, nomes, patrocínios, fundos, mangas
- Agrupe por categoria: FRENTE, COSTAS, MANGA ESQUERDA, MANGA DIREITA, FUNDO
- "selecionado": true para todos (cliente pode desmarcar depois)
- Se for uniforme esportivo: identifique escudo, patrocinadores, número, nome do jogador
- Se for logo: identifique texto e gráfico separadamente
- Se for camiseta: identifique frente, costas e mangas como categorias
- Inclua o fundo/background como elemento separado
- Máximo 15 elementos`

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              {
                type: 'image_url',
                image_url: {
                  url: `data:image/png;base64,${base64Data}`,
                  detail: 'low',
                },
              },
            ],
          },
        ],
        response_format: { type: 'json_object' },
        max_tokens: 2000,
      }),
    })

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`OpenAI erro ${response.status}: ${error.substring(0, 200)}`)
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content

    if (!content) {
      throw new Error('Resposta vazia do OpenAI')
    }

    const parsed = JSON.parse(content)
    const elementos: ElementoIdentificado[] = (parsed.elementos || []).map(
      (e: any, i: number) => ({
        id: e.id || i + 1,
        nome: e.nome || `Elemento ${i + 1}`,
        tipo: e.tipo || 'logo',
        categoria: e.categoria || 'FRENTE',
        descricao: e.descricao || '',
        selecionado: e.selecionado !== false,
      })
    )

    // Registra uso (grátis - identificação não consome créditos)
    if (userId) {
      try {
        await db.usoCredito.create({
          data: {
            userId,
            acao: 'identificar_elementos',
            creditos: 0,
          },
        })
      } catch {}
    }

    return NextResponse.json({
      elementos,
      source: 'openai',
      total: elementos.length,
    })
  } catch (error) {
    console.error('Erro ao identificar elementos:', error)
    // Fallback: retorna elementos genéricos
    return NextResponse.json({
      elementos: gerarElementosGenericos(),
      source: 'fallback',
      mensagem: 'Análise básica (erro na API de IA)',
    })
  }
}

// Gera elementos genéricos baseados em categorias comuns
function gerarElementosGenericos(): ElementoIdentificado[] {
  return [
    { id: 1, nome: 'Fundo da frente', tipo: 'fundo', categoria: 'FRENTE', descricao: 'Background da frente da peça', selecionado: true },
    { id: 2, nome: 'Logo principal', tipo: 'logo', categoria: 'FRENTE', descricao: 'Logo ou escudo principal', selecionado: true },
    { id: 3, nome: 'Texto/Patrocinador', tipo: 'patrocinio', categoria: 'FRENTE', descricao: 'Texto ou patrocinador da frente', selecionado: true },
    { id: 4, nome: 'Número da frente', tipo: 'numero', categoria: 'FRENTE', descricao: 'Número na frente', selecionado: false },
    { id: 5, nome: 'Fundo das costas', tipo: 'fundo', categoria: 'COSTAS', descricao: 'Background das costas', selecionado: true },
    { id: 6, nome: 'Nome/Costas', tipo: 'texto', categoria: 'COSTAS', descricao: 'Nome ou texto nas costas', selecionado: true },
    { id: 7, nome: 'Número das costas', tipo: 'numero', categoria: 'COSTAS', descricao: 'Número nas costas', selecionado: true },
    { id: 8, nome: 'Patrocinador costas', tipo: 'patrocinio', categoria: 'COSTAS', descricao: 'Patrocinador nas costas', selecionado: false },
  ]
}
