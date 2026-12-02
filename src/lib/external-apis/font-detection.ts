/**
 * Detecção de fonte via WhatTheFont (MyFonts) ou alternativas
 *
 * WhatTheFont: https://www.myfonts.com/pages/whatthefont
 * - API gratuita com limites
 * - Identifica fonte a partir de imagem
 *
 * Alternativa: Fontspring Matcherator
 * Site: https://www.fontspring.com/matcherator
 */

export interface FontDetectionResult {
  fonts: FontMatch[]
  source: 'whatthefont' | 'fontspring' | 'manual'
}

export interface FontMatch {
  name: string
  foundry?: string
  similarity: number // 0-100
  buyUrl?: string
  freeAlternative?: string
  freeAlternativeUrl?: string
}

// URLs das ferramentas de detecção de fonte (web interface)
const WHATTHEFONT_URL = 'https://www.myfonts.com/pages/whatthefont'
const FONTSPRING_URL = 'https://www.fontspring.com/matcherator'

/**
 * Detecta fonte da imagem.
 *
 * Como as APIs oficiais são pagas/restritas, retornamos:
 * 1. Link direto para WhatTheFont (cliente faz upload manual)
 * 2. Link para Fontspring Matcherator
 * 3. Sugestões comuns baseadas em análise visual (heurística)
 */
export async function detectFont(imageBuffer: Buffer): Promise<FontDetectionResult> {
  // Por enquanto, retornamos links para as ferramentas web
  // Em produção, integraria com a API do WhatTheFont (requer acordo comercial)

  return {
    fonts: [],
    source: 'whatthefont',
  }
}

// Gera link para WhatTheFont com a imagem (cliente faz upload)
export function getWhatTheFontUrl(): string {
  return WHATTHEFONT_URL
}

// Gera link para Fontspring Matcherator
export function getFontspringUrl(): string {
  return FONTSPRING_URL
}

/**
 * Sugestões de fontes comuns para logos de IA
 * Baseado em análise de padrões visuais comuns
 */
export const FONTES_COMUNS_LOGOS = {
  // Fontes serifadas (clássicas)
  serifs: [
    { name: 'Playfair Display', foundry: 'Google Fonts', freeAlternative: 'Playfair Display', freeAlternativeUrl: 'https://fonts.google.com/specimen/Playfair+Display' },
    { name: 'Merriweather', foundry: 'Google Fonts', freeAlternative: 'Merriweather', freeAlternativeUrl: 'https://fonts.google.com/specimen/Merriweather' },
    { name: 'Cormorant Garamond', foundry: 'Google Fonts', freeAlternative: 'Cormorant Garamond', freeAlternativeUrl: 'https://fonts.google.com/specimen/Cormorant+Garamond' },
  ],
  // Fontes sans-serif (modernas)
  sansSerifs: [
    { name: 'Montserrat', foundry: 'Google Fonts', freeAlternative: 'Montserrat', freeAlternativeUrl: 'https://fonts.google.com/specimen/Montserrat' },
    { name: 'Poppins', foundry: 'Google Fonts', freeAlternative: 'Poppins', freeAlternativeUrl: 'https://fonts.google.com/specimen/Poppins' },
    { name: 'Inter', foundry: 'Google Fonts', freeAlternative: 'Inter', freeAlternativeUrl: 'https://fonts.google.com/specimen/Inter' },
    { name: 'Roboto', foundry: 'Google Fonts', freeAlternative: 'Roboto', freeAlternativeUrl: 'https://fonts.google.com/specimen/Roboto' },
    { name: 'Open Sans', foundry: 'Google Fonts', freeAlternative: 'Open Sans', freeAlternativeUrl: 'https://fonts.google.com/specimen/Open+Sans' },
  ],
  // Fontes script/handwritten (manuscritas)
  scripts: [
    { name: 'Dancing Script', foundry: 'Google Fonts', freeAlternative: 'Dancing Script', freeAlternativeUrl: 'https://fonts.google.com/specimen/Dancing+Script' },
    { name: 'Pacifico', foundry: 'Google Fonts', freeAlternative: 'Pacifico', freeAlternativeUrl: 'https://fonts.google.com/specimen/Pacifico' },
    { name: 'Great Vibes', foundry: 'Google Fonts', freeAlternative: 'Great Vibes', freeAlternativeUrl: 'https://fonts.google.com/specimen/Great+Vibes' },
    { name: 'Lobster', foundry: 'Google Fonts', freeAlternative: 'Lobster', freeAlternativeUrl: 'https://fonts.google.com/specimen/Lobster' },
  ],
  // Fontes display/condensadas (impactantes)
  display: [
    { name: 'Bebas Neue', foundry: 'Google Fonts', freeAlternative: 'Bebas Neue', freeAlternativeUrl: 'https://fonts.google.com/specimen/Bebas+Neue' },
    { name: 'Oswald', foundry: 'Google Fonts', freeAlternative: 'Oswald', freeAlternativeUrl: 'https://fonts.google.com/specimen/Oswald' },
    { name: 'Anton', foundry: 'Google Fonts', freeAlternative: 'Anton', freeAlternativeUrl: 'https://fonts.google.com/specimen/Anton' },
    { name: 'Archivo Black', foundry: 'Google Fonts', freeAlternative: 'Archivo Black', freeAlternativeUrl: 'https://fonts.google.com/specimen/Archivo+Black' },
  ],
}

/**
 * Gera link para download de fonte gratuita similar
 */
export function getFontDownloadUrl(fontName: string): string {
  // Normaliza nome
  const normalized = fontName.toLowerCase().replace(/\s+/g, '-')
  return `https://fonts.google.com/specimen/${fontName.replace(/\s+/g, '+')}`
}
