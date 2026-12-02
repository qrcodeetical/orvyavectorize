/**
 * Análise de imagem via OpenAI Vision API
 * Usa GPT-4o-mini para identificar elementos da imagem:
 * - Textos (e transcrição)
 * - Logos
 * - Formas geométricas
 * - Sujeito principal
 *
 * Preço: ~$0.01 por imagem (GPT-4o-mini)
 */

export interface ImageAnalysisResult {
  // Textos identificados na imagem
  texts: string[]
  // Descrição do sujeito principal
  mainSubject: string
  // Elementos identificados
  elements: {
    type: 'text' | 'logo' | 'shape' | 'illustration' | 'background'
    description: string
    position?: { x: number; y: number; width: number; height: number }
  }[]
  // Cores predominantes (hex)
  dominantColors: string[]
  // Estilo da arte
  style: string
  // Sugestão de fonte (se houver texto)
  suggestedFontStyle?: 'serif' | 'sans-serif' | 'script' | 'display' | 'monospace'
  // Recomendação de configuração
  recommendation: {
    preset: 'logo' | 'ilustracao' | 'pintura' | 'tag'
    maxColors: number
    reason: string
  }
}

const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions'

export async function analyzeWithOpenAIVision(
  imageBase64: string
): Promise<ImageAnalysisResult> {
  const apiKey = process.env.OPENAI_API_KEY

  if (!apiKey) {
    throw new Error('OPENAI_API_KEY não configurado')
  }

  const prompt = `Analise esta imagem e retorne JSON no formato:
{
  "texts": ["texto1", "texto2"],
  "mainSubject": "descrição do sujeito principal",
  "elements": [
    {"type": "text|logo|shape|illustration|background", "description": "..."}
  ],
  "dominantColors": ["#hex1", "#hex2"],
  "style": "descrição do estilo (logo, ilustração, foto, etc)",
  "suggestedFontStyle": "serif|sans-serif|script|display|monospace",
  "recommendation": {
    "preset": "logo|ilustracao|pintura|tag",
    "maxColors": 8,
    "reason": "explicação"
  }
}

Regras:
- Se for logo com poucas cores, sugerir preset "logo" com maxColors baixo (4-8)
- Se for ilustração colorida de IA, sugerir "ilustracao" com 16-32 cores
- Se for foto/render, sugerir "pintura" com 48-96 cores
- Identificar TODOS os textos visíveis (transcrever)
- Listar cores predominantes em hex (#rrggbb)`

  const response = await fetch(OPENAI_API_URL, {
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
                url: `data:image/png;base64,${imageBase64}`,
                detail: 'low',
              },
            },
          ],
        },
      ],
      response_format: { type: 'json_object' },
      max_tokens: 1000,
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`OpenAI Vision erro ${response.status}: ${error.substring(0, 200)}`)
  }

  const data = await response.json()
  const content = data.choices?.[0]?.message?.content

  if (!content) {
    throw new Error('Resposta vazia do OpenAI')
  }

  try {
    const result = JSON.parse(content) as ImageAnalysisResult
    return result
  } catch (e) {
    throw new Error('Resposta inválida do OpenAI (não é JSON válido)')
  }
}

export function isOpenAIConfigured(): boolean {
  return !!process.env.OPENAI_API_KEY
}
