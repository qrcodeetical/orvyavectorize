'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import {
  Upload,
  Image as ImageIcon,
  Download,
  Layers,
  X,
  Sparkles,
  Scissors,
  Palette,
  Settings2,
  Wand2,
  Trash2,
  Eye,
  EyeOff,
  FileImage,
  CheckCircle2,
  AlertCircle,
  Columns2,
  Maximize2,
  Zap,
  Tag,
  Brush,
  Type,
  FileText,
  PenTool,
  Coins,
  ShoppingCart,
  Copy,
  Check,
  LogIn,
  UserPlus,
  Home as HomeIcon,
  Search,
  TrendingUp,
  CreditCard,
  Settings,
  Menu,
} from 'lucide-react'

interface Config {
  suavidade: number
  detalhe: number
  maxCores: number
  removerFundo: boolean
  corFundoBranco: boolean
  removerSpeckle: boolean
  tamanhoSpeckle: number
  mesclarSimilar: boolean
  tolCor: number
  agruparBlocos: boolean
  tolContato: number
  modo: 'vetorizar' | 'extrair' | 'separar'
  forcarPretoBranco?: boolean
  // Novas opções estilo SubliAI/StampLab
  fillMode?: 'solid' | 'gradient' // Chapadas vs Degradê
  partsMode?: 'cutout' | 'layered' // Recortadas vs Em camadas
  groupMode?: 'color' | 'layer' | 'mixed' | 'none' // Agrupamento no arquivo
  melhorarImagem?: boolean // upscale 4x antes de vetarizar
  imaginarFrontal?: boolean // endireitar foto de lado para frontal
  removerFundoPre?: boolean // remover fundo antes de vetarizar
}

// Presets rápidos
type PresetId = 'ilustracao' | 'logo' | 'pintura' | 'tag'

interface Preset {
  id: PresetId
  nome: string
  descricao: string
  icone: React.ComponentType<{ className?: string }>
  config: Partial<Config>
}

const PRESETS: Preset[] = [
  {
    id: 'ilustracao',
    nome: 'Ilustração IA',
    descricao: 'Padrão para imagens de IA',
    icone: Sparkles,
    config: {
      suavidade: 45, detalhe: 55, maxCores: 32, tamanhoSpeckle: 4,
      tolCor: 0.04, tolContato: 1.5,
      removerFundo: true, corFundoBranco: true,
      removerSpeckle: true, mesclarSimilar: true, agruparBlocos: true,
    },
  },
  {
    id: 'logo',
    nome: 'Logo / Ícone',
    descricao: 'Poucas cores, bordas vivas',
    icone: Type,
    config: {
      suavidade: 25, detalhe: 75, maxCores: 8, tamanhoSpeckle: 6,
      tolCor: 0.03, tolContato: 1.0,
      removerFundo: true, corFundoBranco: true,
      removerSpeckle: true, mesclarSimilar: true, agruparBlocos: true,
    },
  },
  {
    id: 'pintura',
    nome: 'Pintura / Render',
    descricao: 'Muitas cores, suave',
    icone: Brush,
    config: {
      suavidade: 65, detalhe: 45, maxCores: 96, tamanhoSpeckle: 2,
      tolCor: 0.06, tolContato: 2.0,
      removerFundo: false, corFundoBranco: true,
      removerSpeckle: false, mesclarSimilar: true, agruparBlocos: true,
    },
  },
  {
    id: 'tag',
    nome: 'Tag Roupas',
    descricao: 'Para impressão de etiquetas',
    icone: Tag,
    config: {
      suavidade: 35, detalhe: 65, maxCores: 16, tamanhoSpeckle: 5,
      tolCor: 0.04, tolContato: 1.0,
      removerFundo: true, corFundoBranco: true,
      removerSpeckle: true, mesclarSimilar: true, agruparBlocos: true,
    },
  },
]

// Formatos de saída (em mm - convertido para viewBox)
type FormatoId = 'original' | 'a4' | 'tag50x120' | 'tag110x50' | 'cartao90x50' | 'custom'

interface Formato {
  id: FormatoId
  nome: string
  largura: number
  altura: number
}

const FORMATOS: Formato[] = [
  { id: 'original', nome: 'Original', largura: 0, altura: 0 },
  { id: 'a4', nome: 'A4 (210x297mm)', largura: 210, altura: 297 },
  { id: 'tag50x120', nome: 'Tag 50x120mm', largura: 50, altura: 120 },
  { id: 'tag110x50', nome: 'Tag 110x50mm', largura: 110, altura: 50 },
  { id: 'cartao90x50', nome: 'Cartão 90x50mm', largura: 90, altura: 50 },
]

interface Camada {
  nome: string
  cor: string
  objetos: number
  visivel: boolean
}

interface ResultadoVetorizacao {
  svg: string
  camadas: { nome: string; cor: string; objetos: number }[]
  estatisticas: { camadas: number; objetos: number; blocos: number; tempoMs: number }
}

export default function Home() {
  const [imagem, setImagem] = useState<string | null>(null)
  const [nomeArquivo, setNomeArquivo] = useState<string>('')
  const [config, setConfig] = useState<Config>({
    suavidade: 45,
    detalhe: 55,
    maxCores: 32,
    removerFundo: true,
    corFundoBranco: true,
    removerSpeckle: true,
    tamanhoSpeckle: 4,
    mesclarSimilar: true,
    tolCor: 0.15,
    agruparBlocos: true,
    tolContato: 1.5,
    modo: 'vetorizar',
    forcarPretoBranco: false,
    fillMode: 'solid', // Chapadas por padrão
    partsMode: 'layered', // Em camadas por padrão
    groupMode: 'color', // Agrupar por cor por padrão
  })
  const [processando, setProcessando] = useState(false)
  const [progresso, setProgresso] = useState(0)
  const [statusMsg, setStatusMsg] = useState('')
  const [resultado, setResultado] = useState<ResultadoVetorizacao | null>(null)
  const [camadasVisiveis, setCamadasVisiveis] = useState<Camada[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [abaAtiva, setAbaAtiva] = useState<'parametros' | 'extrair' | 'camadas'>('parametros')
  const [presetAtivo, setPresetAtivo] = useState<PresetId | null>('ilustracao')
  const [formatoAtivo, setFormatoAtivo] = useState<FormatoId>('original')
  const [modoComparacao, setModoComparacao] = useState(false)
  const [analise, setAnalise] = useState<{
    coresUnicas: number
    coresBrutas?: number
    dimensoes: { width: number; height: number }
    topCores?: { hex: string; percent: number }[]
    sugestao: {
      presetId: PresetId
      config: Partial<Config>
      explicacao: string
    }
  } | null>(null)
  const [sugestaoAceita, setSugestaoAceita] = useState(false)
  const [analiseAndamento, setAnaliseAndamento] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Estado de autenticação e pagamento
  const [user, setUser] = useState<{
    id: string
    email: string
    name: string | null
    credits: number
    plano: string
    planoAte: string | null
    role: string
  } | null>(null)
  const [modalAberto, setModalAberto] = useState<
    | null
    | 'login'
    | 'registro'
    | 'planos'
    | 'pix'
  >(null)
  const [authLoading, setAuthLoading] = useState(false)
  const [authErro, setAuthErro] = useState<string | null>(null)
  const [planos, setPlanos] = useState<any[]>([])
  const [pixData, setPixData] = useState<{
    txId: string
    brCode: string
    qrCode: string
    valor: string
    plano: any
    instrucoes: string[]
  } | null>(null)
  const [pixStatus, setPixStatus] = useState<'pendente' | 'paga' | null>(null)
  const [pixCopied, setPixCopied] = useState(false)
  const [provedor, setProvedor] = useState<'auto' | 'vectorizer-ai' | 'vtracer'>('auto')
  const [provedoresStatus, setProvedoresStatus] = useState<any>(null)
  const [modalFonte, setModalFonte] = useState<any>(null)
  const [paginaAtiva, setPaginaAtiva] = useState<
    | 'inicio'
    | 'vetorizador'
    | 'extrator'
    | 'reconstruir'
    | 'upscaler'
    | 'detector-fonte'
    | 'admin'
    | 'config'
  >('inicio')
  const [pipelineOptions, setPipelineOptions] = useState({
    upscale: true,
    analyze: true,
    removeBackground: true,
    vectorize: true,
    upscaleScale: 2,
    fundoBranco: true,
  })
  const [pipelineSteps, setPipelineSteps] = useState<any[]>([])
  const [pipelineResultado, setPipelineResultado] = useState<any>(null)
  const [editandoImagem, setEditandoImagem] = useState(false)
  const [imagemOriginal, setImagemOriginal] = useState<string | null>(null)

  // Drag and drop
  const [dragOver, setDragOver] = useState(false)

  // Aplica preset e marca como ativo
  const aplicarPreset = (preset: Preset) => {
    setConfig((prev) => ({ ...prev, ...preset.config }))
    setPresetAtivo(preset.id)
  }

  // Atualiza config e desmarca preset se for alteração manual
  const atualizarConfig = (patch: Partial<Config>) => {
    setConfig((prev) => ({ ...prev, ...patch }))
    setPresetAtivo(null)
  }

  const handleFile = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErro('Arquivo inválido. Selecione uma imagem PNG, JPG ou WEBP.')
      return
    }
    setErro(null)
    setNomeArquivo(file.name)

    // Limite de tamanho: 10 MB
    const MAX_SIZE_MB = 10
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setErro(
        `Imagem muito grande (${(file.size / 1024 / 1024).toFixed(1)} MB). ` +
        `Tamanho máximo: ${MAX_SIZE_MB} MB. Redimensione a imagem antes de enviar.`
      )
      return
    }

    // Resize automático se a imagem for muito grande (>2000px)
    // para evitar timeouts e erros 502
    const MAX_DIMENSION = 2000
    try {
      const img = new window.Image()
      const objectUrl = URL.createObjectURL(file)
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = () => reject(new Error('Falha ao carregar imagem'))
        img.src = objectUrl
      })
      URL.revokeObjectURL(objectUrl)

      let finalFile = file
      const needsResize =
        img.naturalWidth > MAX_DIMENSION || img.naturalHeight > MAX_DIMENSION

      if (needsResize) {
        const scale = Math.min(
          MAX_DIMENSION / img.naturalWidth,
          MAX_DIMENSION / img.naturalHeight
        )
        const newW = Math.round(img.naturalWidth * scale)
        const newH = Math.round(img.naturalHeight * scale)

        const canvas = document.createElement('canvas')
        canvas.width = newW
        canvas.height = newH
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas não suportado')
        ctx.drawImage(img, 0, 0, newW, newH)

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Falha no toBlob'))),
            'image/png',
            0.92
          )
        })
        finalFile = new File([blob], file.name, { type: 'image/png' })

        // Avisa o usuário que redimensionou
        setErro(
          `Imagem redimensionada de ${img.naturalWidth}×${img.naturalHeight} ` +
          `para ${newW}×${newH} para evitar timeout. ` +
          `Use o formato "Original" no export para manter estas dimensões.`
        )
        setTimeout(() => setErro(null), 6000)
      }

      const reader = new FileReader()
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string
        setImagem(dataUrl)
        setResultado(null)
        setCamadasVisiveis([])
        setAnalise(null)
        setSugestaoAceita(false)
        // Dispara análise automática
        analisarImagem(dataUrl)
      }
      reader.readAsDataURL(finalFile)
    } catch (e) {
      // Fallback: usa o arquivo original sem resize
      const reader = new FileReader()
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string
        setImagem(dataUrl)
        setResultado(null)
        setCamadasVisiveis([])
        setAnalise(null)
        setSugestaoAceita(false)
        analisarImagem(dataUrl)
      }
      reader.readAsDataURL(file)
    }
  }, [])

  // Analisa imagem e retorna sugestão de configuração
  const analisarImagem = async (imageDataUrl: string, tolerancia?: number) => {
    setAnaliseAndamento(true)
    try {
      const tol = tolerancia ?? Math.round(config.tolCor * 100)
      const res = await fetch('/api/analise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: imageDataUrl,
          toleranciaMescla: tol,
        }),
      })
      const contentType = res.headers.get('Content-Type') || ''
      if (!contentType.includes('application/json')) {
        return // falha silenciosa na análise
      }
      const data = await res.json()
      if (res.ok && data.sugestao) {
        setAnalise(data)
        setSugestaoAceita(false)
      }
    } catch (e) {
      // Falha silenciosa — análise é opcional
      console.error('Falha na análise:', e)
    } finally {
      setAnaliseAndamento(false)
    }
  }

  // Aceita sugestão de configuração
  const aceitarSugestao = () => {
    if (!analise) return
    setConfig((prev) => ({ ...prev, ...analise.sugestao.config }))
    setPresetAtivo(analise.sugestao.presetId)
    setSugestaoAceita(true)
  }

  // Rejeita sugestão — mantém config atual
  const rejeitarSugestao = () => {
    setSugestaoAceita(true) // esconde o card
  }

  // === AUTENTICAÇÃO ===

  // Carrega usuário ao montar
  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((data) => {
        if (data.user) setUser(data.user)
      })
      .catch(() => {})
    // Carrega status dos provedores
    fetch('/api/status-provedores')
      .then((r) => r.json())
      .then((data) => setProvedoresStatus(data.provedores))
      .catch(() => {})
  }, [])

  const fazerLogin = async (email: string, password: string) => {
    setAuthLoading(true)
    setAuthErro(null)
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await r.json()
      if (!r.ok) {
        setAuthErro(data.error || 'Erro ao fazer login')
        return
      }
      setUser(data)
      setModalAberto(null)
    } catch (e) {
      setAuthErro('Erro de conexão')
    } finally {
      setAuthLoading(false)
    }
  }

  const fazerRegistro = async (email: string, password: string, name: string) => {
    setAuthLoading(true)
    setAuthErro(null)
    try {
      const r = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name }),
      })
      const data = await r.json()
      if (!r.ok) {
        setAuthErro(data.error || 'Erro ao registrar')
        return
      }
      setUser(data)
      setModalAberto(null)
    } catch (e) {
      setAuthErro('Erro de conexão')
    } finally {
      setAuthLoading(false)
    }
  }

  const fazerLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    setUser(null)
  }

  // === PAGAMENTO PIX ===

  // Carrega planos ao abrir modal de planos
  useEffect(() => {
    if (modalAberto === 'planos' && planos.length === 0) {
      fetch('/api/pix/plans')
        .then((r) => r.json())
        .then((data) => setPlanos(data.planos || []))
        .catch(() => {})
    }
  }, [modalAberto, planos.length])

  // Cria transação PIX para um plano
  const comprarPlano = async (planoId: string) => {
    if (!user) {
      setModalAberto('login')
      return
    }
    setAuthLoading(true)
    setAuthErro(null)
    try {
      const r = await fetch('/api/pix/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planoId }),
      })
      const data = await r.json()
      if (!r.ok) {
        setAuthErro(data.error || 'Erro ao gerar PIX')
        return
      }
      setPixData(data)
      setPixStatus('pendente')
      setModalAberto('pix')
      // Inicia polling de status
      iniciarPollingStatus(data.txId)
    } catch (e) {
      setAuthErro('Erro de conexão')
    } finally {
      setAuthLoading(false)
    }
  }

  // Polling: verifica status do pagamento a cada 3s
  const iniciarPollingStatus = (txId: string) => {
    const interval = setInterval(async () => {
      try {
        const r = await fetch(`/api/pix/status?txId=${txId}`)
        const data = await r.json()
        if (data.status === 'paga') {
          setPixStatus('paga')
          clearInterval(interval)
          // Recarrega user para atualizar créditos
          const meRes = await fetch('/api/auth/me')
          const meData = await meRes.json()
          if (meData.user) setUser(meData.user)
        }
      } catch {}
    }, 3000)
    // Limpa após 10 minutos
    setTimeout(() => clearInterval(interval), 10 * 60 * 1000)
  }

  // Confirmação manual (sandbox/teste)
  const confirmarManual = async () => {
    if (!pixData) return
    setAuthLoading(true)
    try {
      const r = await fetch('/api/pix/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ txId: pixData.txId }),
      })
      const data = await r.json()
      if (r.ok) {
        setPixStatus('paga')
        // Recarrega user
        const meRes = await fetch('/api/auth/me')
        const meData = await meRes.json()
        if (meData.user) setUser(meData.user)
      } else {
        setAuthErro(data.error || 'Erro ao confirmar')
      }
    } finally {
      setAuthLoading(false)
    }
  }

  const copiarBRCode = async () => {
    if (!pixData) return
    try {
      await navigator.clipboard.writeText(pixData.brCode)
      setPixCopied(true)
      setTimeout(() => setPixCopied(false), 2000)
    } catch {}
  }

  // Editar imagem (melhorar, expandir, corrigir, remover fundo, imaginar frontal)
  const editarImagem = async (operacao: 'melhorar' | 'expandir' | 'corrigir' | 'remover_fundo' | 'imaginar_frontal') => {
    if (!imagem) return
    setEditandoImagem(true)
    setErro(null)
    if (!imagemOriginal) setImagemOriginal(imagem)
    try {
      const res = await fetch('/api/editar-imagem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData: imagem, operacao }),
      })
      const data = await res.json()
      if (res.ok && data.editedImage) {
        setImagem(data.editedImage)
      } else {
        setErro(data.detalhe || data.error || 'Erro ao editar imagem')
      }
    } catch {
      setErro('Erro de conexão')
    } finally {
      setEditandoImagem(false)
    }
  }

  // Detectar fonte da imagem (no próprio sistema)
  const detectarFonte = async () => {
    if (!imagem) return
    setAuthLoading(true)
    setAuthErro(null)
    try {
      const res = await fetch('/api/fonte', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData: imagem }),
      })
      const data = await res.json()
      if (res.ok) {
        setModalFonte(data)
      } else {
        if (data.needsConfig) {
          setAuthErro(
            'Configure WHATFONTIS_API_KEY ou OPENAI_API_KEY no .env.local para detectar fontes'
          )
        } else {
          setAuthErro(data.detalhe || data.error || 'Erro ao detectar fonte')
        }
      }
    } catch (e) {
      setAuthErro('Erro de conexão')
      console.error('Erro ao detectar fonte:', e)
    } finally {
      setAuthLoading(false)
    }
  }

  // Executar pipeline completo (extrair)
  const executarPipeline = async () => {
    if (!imagem) return
    setErro(null)
    setProcessando(true)
    setProgresso(10)
    setPipelineSteps([])
    setPipelineResultado(null)
    setStatusMsg('Iniciando pipeline...')

    try {
      const res = await fetch('/api/extrair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: imagem,
          options: {
            ...pipelineOptions,
            maxCores: config.maxCores,
            forcarPretoBranco: config.forcarPretoBranco,
          },
        }),
      })

      const contentType = res.headers.get('Content-Type') || ''
      if (!contentType.includes('application/json')) {
        throw new Error('Resposta inválida do servidor')
      }

      const data = await res.json()

      if (!res.ok) {
        if (data.needsPayment) {
          setModalAberto('planos')
        }
        throw new Error(data.detalhe || data.error || 'Erro no pipeline')
      }

      setPipelineResultado(data)
      setPipelineSteps(data.steps || [])
      setProgresso(100)
      setStatusMsg(
        `Concluído! ${data.elementos?.length || 0} elementos extraídos em ${(data.estatisticas.duracaoTotalMs / 1000).toFixed(1)}s`
      )
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
      setStatusMsg('')
    } finally {
      setProcessando(false)
      setTimeout(() => setProgresso(0), 2000)
    }
  }

  // Download de elemento individual
  const baixarElemento = (nome: string, svg: string) => {
    baixarBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${nome}.svg`)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
  }

  // Colar imagem da área de transferência
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) {
            handleFile(file)
            break
          }
        }
      }
    }
    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [handleFile])

  const executar = async (modo: Config['modo']) => {
    if (!imagem) {
      setErro('Selecione uma imagem primeiro.')
      return
    }
    setErro(null)
    setProcessando(true)
    setProgresso(10)
    setStatusMsg('Pré-processando imagem...')

    // Simula progresso enquanto processa
    const progressInterval = setInterval(() => {
      setProgresso((p) => (p < 90 ? p + 5 : p))
    }, 500)

    try {
      setStatusMsg(`Vetorizando (${modo})...`)
      const res = await fetch('/api/vetorizar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: imagem,
          config: { ...config, modo },
          provedor,
        }),
      })

      // Trata resposta não-JSON (ex: página de erro HTML do Next.js)
      const contentType = res.headers.get('Content-Type') || ''
      if (!contentType.includes('application/json')) {
        const text = await res.text()
        console.error('Resposta não-JSON:', text.substring(0, 500))
        throw new Error(
          res.status === 500
            ? 'Erro interno no servidor. Tente com uma imagem menor ou menos cores.'
            : `Erro ${res.status}: resposta inválida do servidor`
        )
      }

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.detalhe || data.error || 'Erro ao vetorizar')
      }

      setResultado(data)
      setCamadasVisiveis(
        data.camadas.map((c: { nome: string; cor: string; objetos: number }) => ({ ...c, visivel: true }))
      )
      setProgresso(100)
      setStatusMsg(`Concluído! ${data.estatisticas.camadas} camadas, ${data.estatisticas.objetos} objetos.`)
      setAbaAtiva('camadas')
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
      setStatusMsg('')
    } finally {
      clearInterval(progressInterval)
      setProcessando(false)
      setTimeout(() => setProgresso(0), 2000)
    }
  }

  const baixarSvg = () => {
    if (!resultado) return
    let svgFinal = resultado.svg

    // Se um formato específico foi escolhido, ajusta o viewBox e dimensões
    if (formatoAtivo !== 'original') {
      const formato = FORMATOS.find((f) => f.id === formatoAtivo)
      if (formato && formato.largura > 0) {
        // Substitui width, height e viewBox do SVG
        svgFinal = svgFinal.replace(
          /<svg([^>]*)width="[^"]*"([^>]*)height="[^"]*"([^>]*)viewBox="[^"]*"/,
          `<svg$1width="${formato.largura}mm"$2height="${formato.altura}mm"$3viewBox="0 0 ${formato.largura} ${formato.altura}"`
        )
        // Fallback: se não casou, faz replace simples
        if (!svgFinal.includes(`${formato.largura}mm`)) {
          svgFinal = svgFinal.replace(
            /width="[^"]*"/,
            `width="${formato.largura}mm"`
          ).replace(
            /height="[^"]*"/,
            `height="${formato.altura}mm"`
          ).replace(
            /viewBox="[^"]*"/,
            `viewBox="0 0 ${formato.largura} ${formato.altura}"`
          )
        }
      }
    }

    baixarBlob(new Blob([svgFinal], { type: 'image/svg+xml;charset=utf-8' }), `${nomeArquivo.replace(/\.[^.]+$/, '')}_vetorizado.svg`)
  }

  // Exportar para PDF (SVG embedado em PDF)
  const baixarPdf = async () => {
    if (!resultado) return
    setErro(null)

    try {
      const { jsPDF } = await import('jspdf')
      const { svg2pdf } = await import('svg2pdf.js')

      // Determina dimensões
      let larguraMm = 210
      let alturaMm = 297
      if (formatoAtivo !== 'original') {
        const formato = FORMATOS.find((f) => f.id === formatoAtivo)
        if (formato && formato.largura > 0) {
          larguraMm = formato.largura
          alturaMm = formato.altura
        }
      } else {
        // Usa dimensões do SVG
        const wMatch = resultado.svg.match(/width="(\d+)"/)
        const hMatch = resultado.svg.match(/height="(\d+)"/)
        if (wMatch && hMatch) {
          // Converte pixels para mm (assumindo 96 DPI)
          larguraMm = (parseInt(wMatch[1]) * 25.4) / 96
          alturaMm = (parseInt(hMatch[1]) * 25.4) / 96
        }
      }

      const orientacao = larguraMm > alturaMm ? 'l' : 'p'
      const pdf = new jsPDF({
        orientation: orientacao,
        unit: 'mm',
        format: [Math.max(larguraMm, alturaMm), Math.min(larguraMm, alturaMm)],
      })

      // Parse do SVG e adiciona ao PDF
      const svgElement = new DOMParser().parseFromString(
        resultado.svg,
        'image/svg+xml'
      ).documentElement

      await svg2pdf(svgElement, pdf, {
        x: 0,
        y: 0,
        width: larguraMm,
        height: alturaMm,
      })

      pdf.save(`${nomeArquivo.replace(/\.[^.]+$/, '')}_vetorizado.pdf`)
    } catch (e) {
      setErro(
        'Erro ao gerar PDF: ' +
          (e instanceof Error ? e.message : String(e)) +
          '. Tente exportar como SVG.'
      )
    }
  }

  // Exportar para AI (formato Adobe Illustrator)
  // Arquivos .ai modernos sao PDFs com metadata especial - Illustrator consegue abrir
  const baixarAi = async () => {
    if (!resultado) return
    setErro(null)

    try {
      const { jsPDF } = await import('jspdf')
      const { svg2pdf } = await import('svg2pdf.js')

      // Determina dimensões
      let larguraMm = 210
      let alturaMm = 297
      if (formatoAtivo !== 'original') {
        const formato = FORMATOS.find((f) => f.id === formatoAtivo)
        if (formato && formato.largura > 0) {
          larguraMm = formato.largura
          alturaMm = formato.altura
        }
      } else {
        const wMatch = resultado.svg.match(/width="(\d+)"/)
        const hMatch = resultado.svg.match(/height="(\d+)"/)
        if (wMatch && hMatch) {
          larguraMm = (parseInt(wMatch[1]) * 25.4) / 96
          alturaMm = (parseInt(hMatch[1]) * 25.4) / 96
        }
      }

      const orientacao = larguraMm > alturaMm ? 'l' : 'p'
      const pdf = new jsPDF({
        orientation: orientacao,
        unit: 'mm',
        format: [Math.max(larguraMm, alturaMm), Math.min(larguraMm, alturaMm)],
        compress: false,
      })

      // Adiciona metadata que sinaliza ao Illustrator que e um arquivo AI
      pdf.setProperties({
        title: `${nomeArquivo.replace(/\.[^.]+$/, '')} - ORVYA VECTORIZER`,
        subject: 'Vetorizado com ORVYA VECTORIZER',
        creator: 'ORVYA VECTORIZER',
        producer: 'ORVYA VECTORIZER Web App',
      })

      // Renderiza o SVG no PDF
      const svgElement = new DOMParser().parseFromString(
        resultado.svg,
        'image/svg+xml'
      ).documentElement

      await svg2pdf(svgElement, pdf, {
        x: 0,
        y: 0,
        width: larguraMm,
        height: alturaMm,
      })

      // Salva com extensão .ai
      // Nota: o arquivo gerado e um PDF padrao, mas o Illustrator consegue abrir
      // Para um .ai "legitimo" seria necessario o SDK da Adobe, mas este metodo
      // funciona na pratica para abrir no Illustrator e editar os vetores
      const blob = pdf.output('blob')
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${nomeArquivo.replace(/\.[^.]+$/, '')}_vetorizado.ai`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setErro(
        'Erro ao gerar AI: ' +
          (e instanceof Error ? e.message : String(e)) +
          '. Tente exportar como SVG.'
      )
    }
  }

  const baixarSvgCamada = (nome: string, cor: string) => {
    if (!resultado) return
    // Extrai apenas a layer selecionada do SVG
    const parser = new DOMParser()
    const doc = parser.parseFromString(resultado.svg, 'image/svg+xml')
    const layer = doc.querySelector(`#${CSS.escape(nome)}`)
    if (!layer) return
    const svg = doc.querySelector('svg')
    if (!svg) return
    // Cria novo SVG só com essa layer
    const novoSvg = svg.cloneNode(false) as SVGElement
    novoSvg.appendChild(layer.cloneNode(true))
    const serializer = new XMLSerializer()
    baixarBlob(new Blob([serializer.serializeToString(novoSvg)], { type: 'image/svg+xml;charset=utf-8' }), `${nome}.svg`)
  }

  const toggleCamada = (nome: string) => {
    setCamadasVisiveis((prev) =>
      prev.map((c) => (c.nome === nome ? { ...c, visivel: !c.visivel } : c))
    )
  }

  // SVG filtrado por camadas visíveis
  const svgVisivel = resultado
    ? (() => {
        const parser = new DOMParser()
        const doc = parser.parseFromString(resultado.svg, 'image/svg+xml')
        const svg = doc.querySelector('svg')
        if (!svg) return resultado.svg
        const layers = svg.querySelectorAll('g')
        layers.forEach((layer) => {
          const id = layer.getAttribute('id') || ''
          const camada = camadasVisiveis.find((c) => c.nome === id)
          if (camada && !camada.visivel) {
            layer.setAttribute('style', 'display:none')
          } else {
            layer.removeAttribute('style')
          }
        })
        return new XMLSerializer().serializeToString(svg)
      })()
    : ''

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex">
      {/* Sidebar de navegação - SÓ aparece quando logado */}
      {user && (
      <aside className="w-[200px] bg-zinc-900 border-r border-zinc-800 flex flex-col flex-shrink-0">
        {/* Logo */}
        <div className="p-4 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-orvya-cyan-500 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold leading-none">ORVYA VECTORIZER</h1>
              <p className="text-[10px] text-zinc-500 mt-0.5">v4.0</p>
            </div>
          </div>
        </div>

        {/* Créditos (se logado) */}
        {user && (
          <div className="p-3 border-b border-zinc-800">
            <div className="bg-zinc-800 rounded p-2">
              <div className="text-[10px] text-zinc-500 uppercase">Créditos</div>
              <div className="text-lg font-bold text-orvya-cyan-400">
                {user.plano === 'mensal' || user.plano === 'anual'
                  ? '∞'
                  : user.credits}
              </div>
              {user.plano !== 'free' && (
                <div className="text-[10px] text-zinc-400">
                  {user.plano === 'mensal' ? 'Mensal' : 'Anual'}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Menu de navegação */}
        <nav className="flex-1 overflow-y-auto py-2">
          {[
            { id: 'inicio', icon: HomeIcon, label: 'Início' },
            { id: 'vetorizador', icon: Wand2, label: 'Vetorizador' },
            { id: 'extrator', icon: Scissors, label: 'Extrator' },
            { id: 'reconstruir', icon: Sparkles, label: 'Reconstruir IA' },
            { id: 'upscaler', icon: Maximize2, label: 'Upscaler' },
            { id: 'detector-fonte', icon: Type, label: 'Detector Fonte' },
            ...(user?.role === 'admin' ? [{ id: 'admin', icon: Settings, label: 'Admin' }] : []),
            ...(user?.role === 'admin' ? [{ id: 'config', icon: Settings2, label: 'Config' }] : []),
          ].map((item) => {
            const Icon = item.icon
            const ativo = paginaAtiva === item.id
            return (
              <button
                key={item.id}
                onClick={() => setPaginaAtiva(item.id as any)}
                className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors ${
                  ativo
                    ? 'bg-orvya-cyan-500/10 text-orvya-cyan-400 border-r-2 border-orvya-cyan-500'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
                }`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {item.label}
              </button>
            )
          })}
        </nav>

        {/* Login/Logout no rodapé */}
        <div className="p-3 border-t border-zinc-800">
          {user ? (
            <div className="space-y-2">
              <div className="text-[10px] text-zinc-500 truncate">{user.email}</div>
              <button
                onClick={fazerLogout}
                className="w-full text-xs text-zinc-400 hover:text-zinc-200 py-1.5"
              >
                Sair
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Button
                onClick={() => setModalAberto('login')}
                size="sm"
                variant="ghost"
                className="w-full text-xs h-8 text-zinc-300"
              >
                <LogIn className="w-3.5 h-3.5 mr-1.5" />
                Entrar
              </Button>
              <Button
                onClick={() => setModalAberto('registro')}
                size="sm"
                className="w-full bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white text-xs h-8"
              >
                <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                Criar conta
              </Button>
            </div>
          )}
        </div>
      </aside>
      )}

      {/* Área principal */}
      <div className="flex-1 flex flex-col overflow-hidden">
      {/* Header - só quando logado */}
      {user && (
      <header className="border-b border-zinc-800 px-4 py-3 flex items-center justify-between bg-zinc-900">
        <div>
          <h1 className="text-lg font-bold leading-none">
            {paginaAtiva === 'inicio' && 'Início'}
            {paginaAtiva === 'vetorizador' && 'Vetorizador'}
            {paginaAtiva === 'extrator' && 'Extrator'}
            {paginaAtiva === 'reconstruir' && 'Reconstruir IA'}
            {paginaAtiva === 'upscaler' && 'Upscaler'}
            {paginaAtiva === 'detector-fonte' && 'Detector de Fonte'}
            {paginaAtiva === 'admin' && 'Admin'}
            {paginaAtiva === 'config' && 'Configurações'}
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            {paginaAtiva === 'inicio' && 'Dashboard'}
            {paginaAtiva === 'vetorizador' && 'Converta imagens em vetores SVG'}
            {paginaAtiva === 'extrator' && 'Pipeline completo: melhorar → ler → separar → vetarizar'}
            {paginaAtiva === 'reconstruir' && 'Reconstrução IA FLAT 2D VECTOR + ampliar + vetarizar'}
            {paginaAtiva === 'upscaler' && 'Aumente resolução até 4x com IA'}
            {paginaAtiva === 'detector-fonte' && 'Identifique fontes a partir de imagens'}
            {paginaAtiva === 'admin' && 'Gerenciar clientes, lucros e configurações'}
            {paginaAtiva === 'config' && 'Configure APIs e preferências'}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {user && (
            <Badge
              variant="outline"
              className="border-orvya-cyan-500/40 text-orvya-cyan-300 bg-orvya-cyan-500/10"
            >
              <Coins className="w-3 h-3 mr-1" />
              {user.plano === 'mensal' || user.plano === 'anual'
                ? 'Ilimitado'
                : `${user.credits} créditos`}
            </Badge>
          )}
          {user && user.role !== 'admin' && (
            <Button
              onClick={() => setModalAberto('planos')}
              size="sm"
              className="bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white text-xs h-8"
            >
              <ShoppingCart className="w-3.5 h-3.5 mr-1" />
              Assinar plano
            </Button>
          )}
        </div>
      </header>
      )}

      {/* Conteudo principal - muda conforme página ativa */}
      {!user && <LandingPage onLogin={() => setModalAberto('login')} onRegistro={() => setModalAberto('registro')} />}

      {user && paginaAtiva === 'inicio' && <PaginaInicio user={user} provedoresStatus={provedoresStatus} setPaginaAtiva={setPaginaAtiva} />}

      {user && paginaAtiva === 'upscaler' && (
        <PaginaUpscaler user={user} imagem={imagem} setImagem={setImagem} setErro={setErro} />
      )}

      {user && paginaAtiva === 'reconstruir' && (
        <PaginaReconstruir user={user} setModalAberto={setModalAberto} />
      )}

      {user && paginaAtiva === 'detector-fonte' && (
        <PaginaDetectorFonte
          imagem={imagem}
          setImagem={setImagem}
          detectarFonte={detectarFonte}
          authLoading={authLoading}
          authErro={authErro}
          modalFonte={modalFonte}
          setModalFonte={setModalFonte}
        />
      )}

      {user?.role === 'admin' && paginaAtiva === 'config' && (
        <PaginaConfig provedoresStatus={provedoresStatus} user={user} />
      )}

      {user?.role === 'admin' && paginaAtiva === 'admin' && (
        <PaginaAdmin user={user} />
      )}

      {user && (paginaAtiva === 'vetorizador' || paginaAtiva === 'extrator') && (
      <main className="flex-1 flex overflow-hidden">
        {/* Coluna esquerda - Preview da imagem / SVG */}
        <section className="flex-1 p-4 flex flex-col gap-4 overflow-hidden">
          {/* Zona de upload / preview */}
          <div
            className={`flex-1 rounded-lg border-2 border-dashed transition-colors flex items-center justify-center relative overflow-hidden ${
              dragOver
                ? 'border-orvya-cyan-500 bg-orvya-cyan-500/5'
                : 'border-zinc-700 bg-zinc-900'
            }`}
            onDrop={handleDrop}
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
          >
            {!imagem && !resultado && (
              <div className="text-center p-8">
                <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-zinc-800 flex items-center justify-center">
                  <Upload className="w-10 h-10 text-zinc-500" />
                </div>
                <p className="text-zinc-300 font-medium mb-1">
                  Arraste uma imagem aqui
                </p>
                <p className="text-sm text-zinc-500 mb-4">
                  ou clique para selecionar · Cole com Ctrl+V
                </p>
                <Button
                  onClick={() => inputRef.current?.click()}
                  className="bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white"
                >
                  <FileImage className="w-4 h-4 mr-2" />
                  Selecionar imagem
                </Button>
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleInput}
                />
              </div>
            )}

            {imagem && !resultado && (
              <div className="relative w-full h-full flex items-center justify-center p-4">
                <img
                  src={imagem}
                  alt="Imagem original"
                  className="max-w-full max-h-full object-contain rounded"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute top-2 right-2 bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300"
                  onClick={() => {
                    setImagem(null)
                    setNomeArquivo('')
                    setAnalise(null)
                    setSugestaoAceita(false)
                  }}
                >
                  <X className="w-4 h-4" />
                </Button>
                <div className="absolute bottom-2 left-2 text-xs text-zinc-400 bg-zinc-900/80 px-2 py-1 rounded flex items-center gap-2">
                  <span>{nomeArquivo}</span>
                  {analiseAndamento && (
                    <span className="text-orvya-cyan-400 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-orvya-cyan-400 animate-pulse" />
                      analisando...
                    </span>
                  )}
                  {analise && !analiseAndamento && (
                    <>
                      <span className="text-zinc-600">·</span>
                      <span className="text-zinc-300">{analise.dimensoes.width}×{analise.dimensoes.height}px</span>
                      <span className="text-zinc-600">·</span>
                      <span className="text-orvya-cyan-400 font-medium">{analise.coresUnicas} cores detectadas</span>
                    </>
                  )}
                </div>

                {/* Card de sugestão de configuração + paleta + slider tolerância */}
                {analise && !sugestaoAceita && !analiseAndamento && (
                  <div className="absolute bottom-12 left-2 right-2 max-w-lg mx-auto bg-zinc-900/95 border border-orvya-cyan-500/40 rounded-lg p-3 backdrop-blur">
                    <div className="flex items-start gap-2 mb-2">
                      <div className="w-7 h-7 rounded-full bg-orvya-cyan-500/20 flex items-center justify-center flex-shrink-0">
                        <Sparkles className="w-4 h-4 text-orvya-cyan-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium text-orvya-cyan-300 mb-1">
                          Análise · {analise.coresUnicas} cores principais detectadas
                        </div>
                        <div className="text-[11px] text-zinc-300 leading-relaxed mb-2">
                          {analise.sugestao.explicacao}
                        </div>
                        {/* Paleta de cores top */}
                        {analise.topCores && analise.topCores.length > 0 && (
                          <div className="flex items-center gap-1 mb-2 flex-wrap">
                            <span className="text-[10px] text-zinc-500 mr-1">Top cores:</span>
                            {analise.topCores.slice(0, 10).map((cor, i) => (
                              <div
                                key={i}
                                className="w-5 h-5 rounded border border-zinc-700"
                                style={{ backgroundColor: cor.hex }}
                                title={`${cor.hex} - ${cor.percent}%`}
                              />
                            ))}
                          </div>
                        )}
                        {/* Slider de tolerância de mescla */}
                        <div className="bg-zinc-800/50 rounded p-2 mb-2">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] text-zinc-400 uppercase">
                              Tolerância de mescla
                            </span>
                            <span className="text-xs font-mono text-orvya-cyan-400">
                              {Math.round(config.tolCor * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={30}
                            step={1}
                            value={Math.round(config.tolCor * 100)}
                            onChange={(e) => {
                              const newTol = parseInt(e.target.value)
                              atualizarConfig({ tolCor: newTol / 100 })
                              // Re-analisa com nova tolerância
                              if (imagem) analisarImagem(imagem, newTol)
                            }}
                            className="w-full h-1 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-orvya-cyan-500"
                          />
                          <div className="flex justify-between text-[9px] text-zinc-500 mt-0.5">
                            <span>1% (preciso)</span>
                            <span>30% (agressivo)</span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            onClick={aceitarSugestao}
                            size="sm"
                            className="h-7 px-3 text-xs bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white"
                          >
                            Aplicar sugestão
                          </Button>
                          <Button
                            onClick={rejeitarSugestao}
                            size="sm"
                            variant="ghost"
                            className="h-7 px-3 text-xs text-zinc-400 hover:text-zinc-200"
                          >
                            Ignorar
                          </Button>
                        </div>
                      </div>
                      <button
                        onClick={rejeitarSugestao}
                        className="text-zinc-500 hover:text-zinc-300"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {resultado && (
              <div className="relative w-full h-full flex flex-col p-4 bg-zinc-900 gap-2">
                {/* Barra de ferramentas do resultado */}
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1 text-zinc-400">
                    <button
                      onClick={() => setModoComparacao(!modoComparacao)}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded transition-colors ${
                        modoComparacao
                          ? 'bg-orvya-cyan-500/20 text-orvya-cyan-300'
                          : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                      }`}
                      title="Alternar comparação lado-a-lado"
                    >
                      <Columns2 className="w-3 h-3" />
                      Comparar
                    </button>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 h-7 w-7"
                      onClick={() => setResultado(null)}
                      title="Voltar para original"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 h-7 w-7"
                      onClick={baixarSvg}
                      title="Baixar SVG"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Preview: comparação ou único */}
                <div className={`flex-1 flex gap-2 ${modoComparacao ? 'flex-row' : 'flex-col'} items-center justify-center`}>
                  {modoComparacao && (
                    <div className="flex-1 h-full flex flex-col">
                      <div className="text-[10px] text-zinc-500 mb-1 text-center uppercase tracking-wider">Original</div>
                      <div className="flex-1 flex items-center justify-center bg-zinc-950 rounded overflow-hidden">
                        {imagem && (
                          <img
                            src={imagem}
                            alt="Original"
                            className="max-w-full max-h-full object-contain"
                          />
                        )}
                      </div>
                    </div>
                  )}
                  <div className={`h-full flex flex-col ${modoComparacao ? 'flex-1' : 'w-full'}`}>
                    {modoComparacao && (
                      <div className="text-[10px] text-orvya-cyan-400 mb-1 text-center uppercase tracking-wider font-medium">
                        Vetorizado · {resultado.estatisticas.camadas} camadas
                      </div>
                    )}
                    <div className="flex-1 flex items-center justify-center bg-zinc-950 rounded overflow-hidden">
                      <div
                        className="max-w-full max-h-full object-contain"
                        dangerouslySetInnerHTML={{ __html: svgVisivel }}
                        style={{
                          background:
                            'repeating-conic-gradient(#1a1a1a 0% 25%, #2a2a2a 0% 50%) 50% / 16px 16px',
                          padding: '8px',
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Estatísticas no rodapé */}
                <div className="text-xs text-zinc-400 bg-zinc-950 px-3 py-1.5 rounded flex justify-center gap-4">
                  <span><span className="text-orvya-cyan-400 font-medium">{resultado.estatisticas.camadas}</span> camadas</span>
                  <span><span className="text-orvya-cyan-400 font-medium">{resultado.estatisticas.objetos}</span> objetos</span>
                  <span><span className="text-orvya-cyan-400 font-medium">{resultado.estatisticas.blocos}</span> blocos</span>
                  <span><span className="text-orvya-cyan-400 font-medium">{(resultado.estatisticas.tempoMs / 1000).toFixed(1)}s</span></span>
                </div>
              </div>
            )}

            {/* Loading overlay */}
            {processando && (
              <div className="absolute inset-0 bg-zinc-950/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
                <div className="w-12 h-12 border-4 border-zinc-700 border-t-orvya-cyan-500 rounded-full animate-spin" />
                <p className="text-sm text-zinc-300">{statusMsg}</p>
                <div className="w-64">
                  <Progress value={progresso} className="h-1" />
                </div>
              </div>
            )}
          </div>

          {erro && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-950/50 border border-red-800 text-red-200 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <div className="flex-1">{erro}</div>
              <button onClick={() => setErro(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {statusMsg && !processando && !erro && (
            <div className="flex items-center gap-2 p-2 rounded-lg bg-green-950/50 border border-green-800 text-green-200 text-sm">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <div className="flex-1">{statusMsg}</div>
            </div>
          )}
        </section>

        {/* Coluna direita - Painel de controle estilo Separador IA */}
        <aside className="w-[360px] bg-zinc-900 border-l border-zinc-800 flex flex-col">
          {/* Tabs */}
          <div className="flex border-b border-zinc-800">
            <button
              onClick={() => setAbaAtiva('parametros')}
              className={`flex-1 px-3 py-3 text-xs font-medium flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                abaAtiva === 'parametros'
                  ? 'border-orvya-cyan-500 text-orvya-cyan-400'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              PARAMETROS
            </button>
            <button
              onClick={() => setAbaAtiva('extrair')}
              className={`flex-1 px-3 py-3 text-xs font-medium flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                abaAtiva === 'extrair'
                  ? 'border-orvya-cyan-500 text-orvya-cyan-400'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Scissors className="w-3.5 h-3.5" />
              EXTRAIR
              {pipelineResultado?.elementos?.length > 0 && (
                <Badge variant="outline" className="ml-1 px-1 py-0 h-4 text-[10px] border-zinc-600 text-zinc-300">
                  {pipelineResultado.elementos.length}
                </Badge>
              )}
            </button>
            <button
              onClick={() => setAbaAtiva('camadas')}
              className={`flex-1 px-3 py-3 text-xs font-medium flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                abaAtiva === 'camadas'
                  ? 'border-orvya-cyan-500 text-orvya-cyan-400'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              CAMADAS
              {camadasVisiveis.length > 0 && (
                <Badge variant="outline" className="ml-1 px-1 py-0 h-4 text-[10px] border-zinc-600 text-zinc-300">
                  {camadasVisiveis.length}
                </Badge>
              )}
            </button>
          </div>

          <ScrollArea className="flex-1">
            {abaAtiva === 'parametros' && (
              <div className="p-4 space-y-5">
                {/* Botoes de acao principais */}
                <div className="space-y-2">
                  <Button
                    onClick={() => executar('vetorizar')}
                    disabled={!imagem || processando}
                    className="w-full h-12 bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white font-bold text-sm"
                  >
                    <Wand2 className="w-4 h-4 mr-2" />
                    ORVYA VETORIZAR
                  </Button>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      onClick={() => executar('extrair')}
                      disabled={!imagem || processando}
                      variant="secondary"
                      className="h-10 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100 text-xs font-medium"
                    >
                      <Scissors className="w-3.5 h-3.5 mr-1.5" />
                      EXTRAIR ARTE
                    </Button>
                    <Button
                      onClick={() => executar('separar')}
                      disabled={!imagem || processando}
                      variant="secondary"
                      className="h-10 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100 text-xs font-medium"
                    >
                      <Palette className="w-3.5 h-3.5 mr-1.5" />
                      SEPARAR FIGURAS
                    </Button>
                  </div>
                  {/* Botão Forçar Preto e Branco */}
                  <button
                    onClick={() => {
                      const novoValor = !config.forcarPretoBranco
                      atualizarConfig({
                        forcarPretoBranco: novoValor,
                        ...(novoValor
                          ? { maxCores: 2, mesclarSimilar: true, tolCor: 0.5 }
                          : {}),
                      })
                    }}
                    className={`w-full h-10 rounded text-xs font-medium flex items-center justify-center gap-2 transition-colors border ${
                      config.forcarPretoBranco
                        ? 'bg-zinc-100 border-zinc-100 text-zinc-900'
                        : 'bg-zinc-800 border-zinc-700 text-zinc-100 hover:bg-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-0.5">
                      <div className={`w-3 h-3 rounded-sm ${config.forcarPretoBranco ? 'bg-zinc-900' : 'bg-zinc-100 border border-zinc-500'}`} />
                      <div className={`w-3 h-3 rounded-sm ${config.forcarPretoBranco ? 'bg-zinc-900' : 'bg-zinc-900'}`} />
                    </div>
                    {config.forcarPretoBranco ? 'MODO P&B ATIVO (2 cores)' : 'Forçar Preto e Branco'}
                  </button>

                  {/* Editar Imagem - opções de pré-processamento */}
                  <div className="bg-zinc-800/50 border border-zinc-700 rounded p-2 space-y-2">
                    <div className="text-[10px] text-zinc-400 uppercase font-medium">Editar imagem (1 crédito cada)</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => editarImagem('melhorar')}
                        disabled={!imagem || editandoImagem}
                        className="p-2 rounded bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-xs text-zinc-200 transition-colors disabled:opacity-50 flex flex-col items-center gap-1"
                      >
                        <Maximize2 className="w-4 h-4 text-orvya-cyan-400" />
                        <span>Melhorar qualidade</span>
                        <span className="text-[9px] text-zinc-500">Upscale 4x + IA</span>
                      </button>
                      <button
                        onClick={() => editarImagem('corrigir')}
                        disabled={!imagem || editandoImagem}
                        className="p-2 rounded bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-xs text-zinc-200 transition-colors disabled:opacity-50 flex flex-col items-center gap-1"
                      >
                        <Wand2 className="w-4 h-4 text-orvya-cyan-400" />
                        <span>Corrigir detalhes</span>
                        <span className="text-[9px] text-zinc-500">Reconstrói áreas</span>
                      </button>
                      <button
                        onClick={() => editarImagem('expandir')}
                        disabled={!imagem || editandoImagem}
                        className="p-2 rounded bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-xs text-zinc-200 transition-colors disabled:opacity-50 flex flex-col items-center gap-1"
                      >
                        <Columns2 className="w-4 h-4 text-orvya-cyan-400" />
                        <span>Expandir imagem</span>
                        <span className="text-[9px] text-zinc-500">Estende bordas</span>
                      </button>
                      <button
                        onClick={() => editarImagem('remover_fundo')}
                        disabled={!imagem || editandoImagem}
                        className="p-2 rounded bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-xs text-zinc-200 transition-colors disabled:opacity-50 flex flex-col items-center gap-1"
                      >
                        <Scissors className="w-4 h-4 text-orvya-cyan-400" />
                        <span>Remover fundo</span>
                        <span className="text-[9px] text-zinc-500">Isola sujeito</span>
                      </button>
                      <button
                        onClick={() => editarImagem('imaginar_frontal')}
                        disabled={!imagem || editandoImagem}
                        className="p-2 rounded bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-xs text-zinc-200 transition-colors disabled:opacity-50 flex flex-col items-center gap-1"
                      >
                        <Sparkles className="w-4 h-4 text-orvya-cyan-400" />
                        <span>Imaginar frontal</span>
                        <span className="text-[9px] text-zinc-500">Foto de lado → frente</span>
                      </button>
                      <button
                        onClick={() => { setImagem(imagemOriginal || imagem); setImagemOriginal(null) }}
                        disabled={!imagemOriginal}
                        className="p-2 rounded bg-red-900/30 border border-red-800/50 hover:bg-red-900/50 text-xs text-red-300 transition-colors disabled:opacity-50 flex flex-col items-center gap-1"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Desfazer</span>
                        <span className="text-[9px] text-zinc-500">Voltar original</span>
                      </button>
                    </div>
                    {editandoImagem && (
                      <div className="flex items-center gap-2 text-[10px] text-orvya-cyan-400">
                        <div className="w-3 h-3 border-2 border-zinc-700 border-t-orvya-cyan-500 rounded-full animate-spin" />
                        Processando imagem...
                      </div>
                    )}
                  </div>

                  {/* Botão Detectar Fonte */}
                  <button
                    onClick={detectarFonte}
                    disabled={!imagem || authLoading}
                    className="w-full h-10 rounded text-xs font-medium flex items-center justify-center gap-2 transition-colors border bg-zinc-800 border-zinc-700 text-zinc-100 hover:bg-zinc-700 disabled:opacity-50"
                  >
                    <Type className="w-3.5 h-3.5" />
                    Detectar Fonte
                  </button>
                </div>

                <Separator className="bg-zinc-800" />

                {/* Parametros com sliders */}
                <ParamSlider
                  label="Suavidade"
                  value={config.suavidade}
                  min={0}
                  max={100}
                  step={5}
                  onChange={(v) => atualizarConfig({ suavidade: v })}
                />
                <ParamSlider
                  label="Detalhe"
                  value={config.detalhe}
                  min={0}
                  max={100}
                  step={5}
                  onChange={(v) => atualizarConfig({ detalhe: v })}
                />
                <ParamSliderComInput
                  label="Max. cores"
                  value={config.maxCores}
                  min={2}
                  max={256}
                  step={1}
                  onChange={(v) => atualizarConfig({ maxCores: v })}
                  mostrarInfo={analise ? `${analise.coresUnicas} cores detectadas` : undefined}
                />
                <ParamSlider
                  label="Speckle (px)"
                  value={config.tamanhoSpeckle}
                  min={1}
                  max={50}
                  step={1}
                  onChange={(v) => atualizarConfig({ tamanhoSpeckle: v })}
                />
                <ParamSlider
                  label="Tol. cor (%)"
                  value={Math.round(config.tolCor * 100)}
                  min={1}
                  max={20}
                  step={1}
                  onChange={(v) => atualizarConfig({ tolCor: v / 100 })}
                />
                <ParamSlider
                  label="Tol. contato (mm)"
                  value={config.tolContato}
                  min={0}
                  max={10}
                  step={0.5}
                  onChange={(v) => atualizarConfig({ tolContato: v })}
                />

                <Separator className="bg-zinc-800" />

                {/* Toggles */}
                <div className="space-y-3">
                  <ToggleRow
                    label="Remover fundo"
                    checked={config.removerFundo}
                    onChange={(v) => atualizarConfig({ removerFundo: v })}
                  />
                  <ToggleRow
                    label="Limpar speckles"
                    checked={config.removerSpeckle}
                    onChange={(v) => atualizarConfig({ removerSpeckle: v })}
                  />
                  <ToggleRow
                    label="Mesclar similares"
                    checked={config.mesclarSimilar}
                    onChange={(v) => atualizarConfig({ mesclarSimilar: v })}
                  />
                  <ToggleRow
                    label="Agrupar blocos"
                    checked={config.agruparBlocos}
                    onChange={(v) => atualizarConfig({ agruparBlocos: v })}
                  />
                </div>

                <Separator className="bg-zinc-800" />

                {/* Fundo branco/preto */}
                <div>
                  <Label className="text-xs text-zinc-400 uppercase tracking-wider mb-2 block">
                    Cor do fundo
                  </Label>
                  <RadioGroup
                    value={config.corFundoBranco ? 'branco' : 'preto'}
                    onValueChange={(v) =>
                      atualizarConfig({ corFundoBranco: v === 'branco' })
                    }
                    className="grid grid-cols-2 gap-2"
                  >
                    <div className="flex items-center gap-2 bg-zinc-800 rounded px-3 py-2 cursor-pointer hover:bg-zinc-700">
                      <RadioGroupItem value="branco" id="branco" />
                      <Label htmlFor="branco" className="text-sm cursor-pointer">Branco</Label>
                    </div>
                    <div className="flex items-center gap-2 bg-zinc-800 rounded px-3 py-2 cursor-pointer hover:bg-zinc-700">
                      <RadioGroupItem value="preto" id="preto" />
                      <Label htmlFor="preto" className="text-sm cursor-pointer">Preto</Label>
                    </div>
                  </RadioGroup>
                </div>

                <Separator className="bg-zinc-800" />

                {/* Formato de saída */}
                <div>
                  <Label className="text-xs text-zinc-400 uppercase tracking-wider mb-2 block flex items-center gap-1.5">
                    <Maximize2 className="w-3 h-3" />
                    Formato de saída
                  </Label>
                  <div className="grid grid-cols-1 gap-1">
                    {FORMATOS.map((formato) => {
                      const ativo = formatoAtivo === formato.id
                      return (
                        <button
                          key={formato.id}
                          onClick={() => setFormatoAtivo(formato.id)}
                          className={`flex items-center justify-between px-3 py-2 rounded text-xs transition-colors border ${
                            ativo
                              ? 'bg-orvya-cyan-500/10 border-orvya-cyan-500 text-orvya-cyan-300'
                              : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
                          }`}
                        >
                          <span>{formato.nome}</span>
                          {formato.largura > 0 && (
                            <span className="text-[10px] opacity-60 font-mono">
                              {formato.largura}×{formato.altura}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <Separator className="bg-zinc-800" />

                {/* Cores: Chapadas vs Degradê */}
                <div>
                  <Label className="text-xs text-zinc-400 uppercase tracking-wider mb-2 block">
                    Cores
                  </Label>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      onClick={() => atualizarConfig({ fillMode: 'solid' })}
                      className={`p-2 rounded text-xs transition-colors border ${
                        config.fillMode === 'solid'
                          ? 'bg-orvya-cyan-500/10 border-orvya-cyan-500 text-orvya-cyan-300'
                          : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
                      }`}
                    >
                      Chapadas
                    </button>
                    <button
                      onClick={() => atualizarConfig({ fillMode: 'gradient' })}
                      className={`p-2 rounded text-xs transition-colors border ${
                        config.fillMode === 'gradient'
                          ? 'bg-orvya-cyan-500/10 border-orvya-cyan-500 text-orvya-cyan-300'
                          : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
                      }`}
                    >
                      Com degradê
                    </button>
                  </div>
                </div>

                {/* Partes do vetor: Recortadas vs Em camadas */}
                <div>
                  <Label className="text-xs text-zinc-400 uppercase tracking-wider mb-2 block">
                    Partes do vetor
                  </Label>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      onClick={() => atualizarConfig({ partsMode: 'cutout' })}
                      className={`p-2 rounded text-xs transition-colors border ${
                        config.partsMode === 'cutout'
                          ? 'bg-orvya-cyan-500/10 border-orvya-cyan-500 text-orvya-cyan-300'
                          : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
                      }`}
                    >
                      Recortadas
                    </button>
                    <button
                      onClick={() => atualizarConfig({ partsMode: 'layered' })}
                      className={`p-2 rounded text-xs transition-colors border ${
                        config.partsMode === 'layered'
                          ? 'bg-orvya-cyan-500/10 border-orvya-cyan-500 text-orvya-cyan-300'
                          : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
                      }`}
                    >
                      Em camadas
                    </button>
                  </div>
                </div>

                {/* Grupos no arquivo */}
                <div>
                  <Label className="text-xs text-zinc-400 uppercase tracking-wider mb-2 block">
                    Grupos no arquivo
                  </Label>
                  <div className="grid grid-cols-2 gap-1">
                    {[
                      { value: 'color', label: 'Por cor' },
                      { value: 'layer', label: 'Por camada' },
                      { value: 'mixed', label: 'Mistura' },
                      { value: 'none', label: 'Sem grupos' },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => atualizarConfig({ groupMode: opt.value as any })}
                        className={`p-2 rounded text-xs transition-colors border ${
                          config.groupMode === opt.value
                            ? 'bg-orvya-cyan-500/10 border-orvya-cyan-500 text-orvya-cyan-300'
                            : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-zinc-500 mt-1">
                    Efeito visível no painel de objetos do Corel/Illustrator
                  </p>
                </div>
              </div>
            )}

            {abaAtiva === 'extrair' && (
              <ExtratorStampLabStyle
                imagem={imagem}
                setImagem={setImagem}
                user={user}
                setModalAberto={setModalAberto}
              />
            )}

            {abaAtiva === 'camadas' && (
              <div className="p-3 space-y-1">
                {camadasVisiveis.length === 0 && (
                  <div className="text-center text-zinc-500 text-sm py-12">
                    <Layers className="w-10 h-10 mx-auto mb-2 opacity-50" />
                    Nenhuma camada ainda.<br />
                    Vetorize uma imagem para ver as camadas.
                  </div>
                )}
                {camadasVisiveis.map((camada) => (
                  <div
                    key={camada.nome}
                    className="flex items-center gap-2 p-2 rounded hover:bg-zinc-800 group"
                  >
                    <button
                      onClick={() => toggleCamada(camada.nome)}
                      className="text-zinc-400 hover:text-zinc-100"
                    >
                      {camada.visivel ? (
                        <Eye className="w-4 h-4" />
                      ) : (
                        <EyeOff className="w-4 h-4" />
                      )}
                    </button>
                    <div
                      className="w-4 h-4 rounded border border-zinc-700"
                      style={{ backgroundColor: camada.cor }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-zinc-200 truncate">{camada.nome}</div>
                      <div className="text-[10px] text-zinc-500">
                        {camada.objetos} objetos
                      </div>
                    </div>
                    <button
                      onClick={() => baixarSvgCamada(camada.nome, camada.cor)}
                      className="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-zinc-100"
                      title="Baixar esta camada"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {camadasVisiveis.length > 0 && (
                  <div className="pt-2 border-t border-zinc-800 mt-2 space-y-2">
                    <div className="text-[10px] text-zinc-500 uppercase tracking-wider text-center">
                      Exportar
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      <Button
                        onClick={baixarSvg}
                        className="bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white"
                        size="sm"
                        title="Baixar SVG (compatível com CorelDRAW e Illustrator)"
                      >
                        <Download className="w-3 h-3" />
                        SVG
                      </Button>
                      <Button
                        onClick={baixarPdf}
                        className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100"
                        size="sm"
                        title="Baixar PDF (para impressão)"
                      >
                        <FileText className="w-3 h-3" />
                        PDF
                      </Button>
                      <Button
                        onClick={baixarAi}
                        className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100"
                        size="sm"
                        title="Baixar AI (Adobe Illustrator)"
                      >
                        <PenTool className="w-3 h-3" />
                        AI
                      </Button>
                    </div>
                    <Button
                      onClick={baixarSvg}
                      variant="outline"
                      className="w-full border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                      size="sm"
                    >
                      <Download className="w-3 h-3 mr-2" />
                      SVG completo (com layers)
                    </Button>
                  </div>
                )}
              </div>
            )}
          </ScrollArea>

          {/* Footer do painel */}
          <div className="border-t border-zinc-800 p-3 text-[10px] text-zinc-500 text-center">
            {resultado
              ? `Processado em ${(resultado.estatisticas.tempoMs / 1000).toFixed(1)}s`
              : 'Pronto · Cole (Ctrl+V) ou arraste uma imagem'}
          </div>
        </aside>
      </main>
      )}

      {/* Fecha área principal */}
      </div>

      {/* === MODAIS === */}

      {/* Modal de Login */}
      {modalAberto === 'login' && (
        <AuthModal
          tipo="login"
          loading={authLoading}
          erro={authErro}
          onSubmit={fazerLogin}
          onClose={() => setModalAberto(null)}
          onSwitch={() => {
            setAuthErro(null)
            setModalAberto('registro')
          }}
        />
      )}

      {/* Modal de Registro */}
      {modalAberto === 'registro' && (
        <AuthModal
          tipo="registro"
          loading={authLoading}
          erro={authErro}
          onSubmit={fazerRegistro}
          onClose={() => setModalAberto(null)}
          onSwitch={() => {
            setAuthErro(null)
            setModalAberto('login')
          }}
        />
      )}

      {/* Modal de Planos */}
      {modalAberto === 'planos' && (
        <PlansModal
          planos={planos}
          user={user}
          onComprar={comprarPlano}
          onClose={() => setModalAberto(null)}
          loading={authLoading}
          erro={authErro}
        />
      )}

      {/* Modal de PIX */}
      {modalAberto === 'pix' && pixData && (
        <PixModal
          pixData={pixData}
          status={pixStatus}
          loading={authLoading}
          erro={authErro}
          onCopiar={copiarBRCode}
          copied={pixCopied}
          onConfirmarManual={confirmarManual}
          onClose={() => {
            setModalAberto(null)
            setPixData(null)
            setPixStatus(null)
          }}
        />
      )}

      {/* Modal de Detecção de Fonte - PRÓPRIO SISTEMA */}
      {modalFonte && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setModalFonte(null)}
        >
          <div
            className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
                <Type className="w-5 h-5 text-orvya-cyan-500" />
                Fonte Detectada
              </h2>
              <button
                onClick={() => setModalFonte(null)}
                className="text-zinc-500 hover:text-zinc-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalFonte.matches && modalFonte.matches.length > 0 ? (
              <>
                <p className="text-sm text-zinc-400 mb-4">
                  Encontradas <span className="text-orvya-cyan-400 font-medium">{modalFonte.totalFound}</span> fontes similares:
                </p>

                {/* Lista de fontes detectadas */}
                <div className="space-y-2 mb-4">
                  {modalFonte.matches.map((match: any, i: number) => (
                    <div
                      key={i}
                      className={`p-3 rounded border ${
                        i === 0
                          ? 'bg-orvya-cyan-500/10 border-orvya-cyan-500'
                          : 'bg-zinc-800 border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          {i === 0 && (
                            <Badge className="bg-orvya-cyan-500 text-white text-[9px]">
                              MELHOR MATCH
                            </Badge>
                          )}
                          <span className="text-sm font-medium text-zinc-100">
                            {match.name}
                          </span>
                          {match.free && (
                            <Badge className="bg-green-500/20 text-green-300 border-green-500/30 text-[9px]">
                              Grátis
                            </Badge>
                          )}
                        </div>
                        <span className="text-xs text-zinc-400">
                          {match.similarity}% similar
                        </span>
                      </div>
                      {match.foundry && (
                        <div className="text-[10px] text-zinc-500 mb-1">
                          Foundry: {match.foundry}
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        {/* Barra de similaridade */}
                        <div className="flex-1 h-1.5 bg-zinc-700 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-orvya-cyan-500 rounded-full"
                            style={{ width: `${match.similarity}%` }}
                          />
                        </div>
                        {match.downloadUrl && (
                          <a
                            href={match.downloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-orvya-cyan-400 hover:text-orvya-cyan-300"
                          >
                            Download
                          </a>
                        )}
                        {match.buyUrl && (
                          <a
                            href={match.buyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-zinc-400 hover:text-zinc-300"
                          >
                            Comprar
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-zinc-800/50 rounded p-3 text-xs text-zinc-400">
                  <strong className="text-zinc-300">Dica:</strong> Para melhor detecção, use uma imagem com texto claro e bem visível.
                  Recorte apenas a parte do texto antes de fazer upload.
                </div>
              </>
            ) : (
              <div className="text-center py-8">
                <p className="text-zinc-400 mb-4">
                  Nenhuma fonte encontrada. Tente com uma imagem mais clara do texto.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// Componente: Slider com label e valor
function ParamSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <Label className="text-xs text-zinc-400 uppercase tracking-wider">
          {label}
        </Label>
        <span className="text-sm font-mono text-zinc-100 bg-zinc-800 px-2 py-0.5 rounded">
          {value}
        </span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(v) => onChange(v[0])}
        className="[&_[role=slider]]:bg-orvya-cyan-500 [&_[role=slider]]:border-orvya-cyan-400 [&_[role=slider]]:h-4 [&_[role=slider]]:w-4 [&_.bg-primary]:bg-zinc-700"
      />
    </div>
  )
}

// Componente: Slider com input numérico manual (para Max. cores)
function ParamSliderComInput({
  label,
  value,
  min,
  max,
  step,
  onChange,
  mostrarInfo,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
  mostrarInfo?: string
}) {
  const [inputValue, setInputValue] = useState(String(value))

  // Sincroniza input com value externo
  useEffect(() => {
    setInputValue(String(value))
  }, [value])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value)
  }

  const handleInputCommit = () => {
    let v = parseInt(inputValue, 10)
    if (isNaN(v)) v = value
    v = Math.max(min, Math.min(max, v))
    setInputValue(String(v))
    if (v !== value) onChange(v)
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <Label className="text-xs text-zinc-400 uppercase tracking-wider">
          {label}
        </Label>
        <div className="flex items-center gap-1">
          {mostrarInfo && (
            <span className="text-[10px] text-orvya-cyan-400 bg-orvya-cyan-500/10 px-1.5 py-0.5 rounded">
              {mostrarInfo}
            </span>
          )}
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={inputValue}
            onChange={handleInputChange}
            onBlur={handleInputCommit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                ;(e.target as HTMLInputElement).blur()
              }
            }}
            className="w-16 text-sm font-mono text-zinc-100 bg-zinc-800 px-2 py-0.5 rounded border border-zinc-700 focus:border-orvya-cyan-500 focus:outline-none text-right"
          />
        </div>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(v) => onChange(v[0])}
        className="[&_[role=slider]]:bg-orvya-cyan-500 [&_[role=slider]]:border-orvya-cyan-400 [&_[role=slider]]:h-4 [&_[role=slider]]:w-4 [&_.bg-primary]:bg-zinc-700"
      />
    </div>
  )
}

// Componente: Toggle row
function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between">
      <Label className="text-sm text-zinc-200 cursor-pointer">{label}</Label>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        className="data-[state=checked]:bg-orvya-cyan-500"
      />
    </div>
  )
}

// === MODAIS ===

// Modal de Login/Registro
function AuthModal({
  tipo,
  loading,
  erro,
  onSubmit,
  onClose,
  onSwitch,
}: {
  tipo: 'login' | 'registro'
  loading: boolean
  erro: string | null
  onSubmit: (email: string, password: string, name: string) => void
  onClose: () => void
  onSwitch: () => void
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(email, password, name)
  }

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            {tipo === 'login' ? (
              <>
                <LogIn className="w-5 h-5 text-orvya-cyan-500" />
                Entrar
              </>
            ) : (
              <>
                <UserPlus className="w-5 h-5 text-orvya-cyan-500" />
                Criar conta
              </>
            )}
          </h2>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-zinc-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {tipo === 'registro' && (
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Nome (opcional)</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded px-3 py-2 text-zinc-100 focus:border-orvya-cyan-500 focus:outline-none"
                placeholder="Seu nome"
              />
            </div>
          )}
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded px-3 py-2 text-zinc-100 focus:border-orvya-cyan-500 focus:outline-none"
              placeholder="voce@email.com"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Senha</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded px-3 py-2 text-zinc-100 focus:border-orvya-cyan-500 focus:outline-none"
              placeholder="Mínimo 6 caracteres"
            />
          </div>

          {erro && (
            <div className="text-red-400 text-sm bg-red-950/30 border border-red-800/50 rounded p-2">
              {erro}
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white"
          >
            {loading
              ? 'Carregando...'
              : tipo === 'login'
              ? 'Entrar'
              : 'Criar conta'}
          </Button>

          {tipo === 'registro' && (
            <p className="text-xs text-zinc-500 text-center">
              Ao criar conta você ganha <span className="text-orvya-cyan-400">5 créditos grátis</span> para testar
            </p>
          )}
        </form>

        <div className="mt-4 pt-4 border-t border-zinc-800 text-center text-sm">
          {tipo === 'login' ? (
            <>
              <span className="text-zinc-400">Não tem conta?</span>{' '}
              <button
                onClick={onSwitch}
                className="text-orvya-cyan-400 hover:text-orvya-cyan-300"
              >
                Criar agora
              </button>
            </>
          ) : (
            <>
              <span className="text-zinc-400">Já tem conta?</span>{' '}
              <button
                onClick={onSwitch}
                className="text-orvya-cyan-400 hover:text-orvya-cyan-300"
              >
                Entrar
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// Modal de Planos
function PlansModal({
  planos,
  user,
  onComprar,
  onClose,
  loading,
  erro,
}: {
  planos: any[]
  user: any
  onComprar: (planoId: string) => void
  onClose: () => void
  loading: boolean
  erro: string | null
}) {
  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold text-zinc-100">Comprar créditos</h2>
            <p className="text-sm text-zinc-400 mt-1">
              Pague via PIX e receba créditos automaticamente
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-zinc-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!user && (
          <div className="mb-4 p-3 rounded bg-orvya-navy-900/30 border border-orvya-navy-700/50 text-orvya-cyan-200 text-sm">
            Faça login para comprar créditos.
          </div>
        )}

        {erro && (
          <div className="mb-4 text-red-400 text-sm bg-red-950/30 border border-red-800/50 rounded p-2">
            {erro}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {planos.map((plano) => (
            <div
              key={plano.id}
              className={`border rounded-lg p-4 flex flex-col ${
                plano.tipo === 'mensal' || plano.tipo === 'anual'
                  ? 'border-orvya-cyan-500/40 bg-orvya-cyan-500/5'
                  : 'border-zinc-700 bg-zinc-800/50'
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="font-bold text-zinc-100">{plano.nome}</h3>
                  <p className="text-xs text-zinc-400 mt-1">{plano.descricao}</p>
                </div>
                {plano.bonus && (
                  <Badge className="bg-orvya-cyan-500/20 text-orvya-cyan-300 border-orvya-cyan-500/30 text-[10px]">
                    {plano.bonus}
                  </Badge>
                )}
              </div>
              <div className="text-2xl font-bold text-orvya-cyan-400 my-3">
                {plano.valorFormatado}
              </div>
              <div className="text-xs text-zinc-500 mb-3">
                {plano.creditos > 0
                  ? `${plano.creditos} créditos`
                  : 'Vetorizações ilimitadas'}
              </div>
              <Button
                onClick={() => onComprar(plano.id)}
                disabled={!user || loading}
                className="w-full mt-auto bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white disabled:opacity-50"
              >
                {loading ? 'Carregando...' : 'Comprar via PIX'}
              </Button>
            </div>
          ))}
        </div>

        <div className="mt-4 pt-4 border-t border-zinc-800 text-xs text-zinc-500">
          <p className="mb-1">💡 Como funciona:</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Escolha um plano e clique em "Comprar via PIX"</li>
            <li>Será gerado um QR Code PIX</li>
            <li>Pague usando o app do seu banco</li>
            <li>Os créditos são liberados automaticamente após o pagamento</li>
            <li>O desenvolvedor recebe notificação do pagamento com seus dados</li>
          </ol>
        </div>
      </div>
    </div>
  )
}

// Modal de Pagamento PIX
function PixModal({
  pixData,
  status,
  loading,
  erro,
  onCopiar,
  copied,
  onConfirmarManual,
  onClose,
}: {
  pixData: any
  status: 'pendente' | 'paga' | null
  loading: boolean
  erro: string | null
  onCopiar: () => void
  copied: boolean
  onConfirmarManual: () => void
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-zinc-100">Pagamento PIX</h2>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-zinc-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {status === 'paga' ? (
          <div className="text-center py-6">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-500/20 flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10 text-green-400" />
            </div>
            <h3 className="text-lg font-bold text-zinc-100 mb-2">Pagamento confirmado!</h3>
            <p className="text-sm text-zinc-400 mb-4">
              {pixData.plano.creditos > 0
                ? `${pixData.plano.creditos} créditos adicionados à sua conta.`
                : `Plano ${pixData.plano.nome} ativado com sucesso.`}
            </p>
            <Button
              onClick={onClose}
              className="bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white"
            >
              Continuar
            </Button>
          </div>
        ) : (
          <>
            <div className="text-center mb-4">
              <div className="text-sm text-zinc-400">{pixData.plano.nome}</div>
              <div className="text-3xl font-bold text-orvya-cyan-400 mt-1">
                R$ {pixData.valor}
              </div>
            </div>

            {/* QR Code */}
            <div className="bg-white p-3 rounded-lg mx-auto w-fit mb-4">
              <img
                src={pixData.qrCode}
                alt="QR Code PIX"
                className="w-64 h-64"
              />
            </div>

            <p className="text-xs text-zinc-400 text-center mb-4">
              Escaneie o QR Code com o app do seu banco
            </p>

            {/* Copia e Cola */}
            <div className="mb-4">
              <label className="text-xs text-zinc-400 block mb-1">
                Ou copie o código PIX:
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={pixData.brCode}
                  className="flex-1 bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-300 font-mono"
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                />
                <Button
                  onClick={onCopiar}
                  size="sm"
                  className="bg-zinc-700 hover:bg-zinc-600 text-zinc-100"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copiar
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Instruções */}
            <div className="bg-zinc-800/50 rounded p-3 mb-4">
              <ol className="text-xs text-zinc-300 space-y-1 list-decimal list-inside">
                {pixData.instrucoes.map((inst: string, i: number) => (
                  <li key={i}>{inst}</li>
                ))}
              </ol>
            </div>

            {erro && (
              <div className="mb-4 text-red-400 text-sm bg-red-950/30 border border-red-800/50 rounded p-2">
                {erro}
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-zinc-500 mb-3">
              <div className="w-2 h-2 rounded-full bg-orvya-cyan-400 animate-pulse" />
              Aguardando pagamento...
            </div>

            {/* Confirmação manual (sandbox) */}
            <Button
              onClick={onConfirmarManual}
              disabled={loading}
              variant="outline"
              className="w-full border-zinc-700 text-zinc-300 hover:bg-zinc-800 text-xs"
            >
              {loading ? 'Processando...' : 'Já paguei (confirmar manual)'}
            </Button>
            <p className="text-[10px] text-zinc-600 mt-2 text-center">
              Em produção, a confirmação é automática via webhook do provedor PIX.
            </p>
          </>
        )}
      </div>
    </div>
  )
}

// ============================================================
// PÁGINA: INÍCIO (Dashboard)
// ============================================================
function PaginaInicio({
  user,
  provedoresStatus,
  setPaginaAtiva,
}: {
  user: any
  provedoresStatus: any
  setPaginaAtiva: (p: any) => void
}) {
  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Hero */}
        <div className="text-center py-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-orvya-cyan-500 flex items-center justify-center">
            <Sparkles className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-3xl font-bold mb-2">
            {user ? `Bem-vindo!` : 'ORVYA VECTORIZER'}
          </h2>
          <p className="text-zinc-400">
            Sistema profissional de vetorização com IA — converta imagens em vetores editáveis
          </p>
        </div>

        {/* Cards de ferramentas */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <ToolCard
            icon={Wand2}
            title="Vetorizador"
            description="Converta imagens em SVG com ORVYA"
            custo="1 crédito"
            onClick={() => setPaginaAtiva('vetorizador')}
          />
          <ToolCard
            icon={Scissors}
            title="Extrator"
            description="Pipeline completo: melhorar → separar → vetarizar"
            custo="5 créditos"
            onClick={() => setPaginaAtiva('extrator')}
          />
          <ToolCard
            icon={Maximize2}
            title="Upscaler"
            description="Aumente resolução até 4x com Real-ESRGAN"
            custo="1 crédito"
            onClick={() => setPaginaAtiva('upscaler')}
          />
          <ToolCard
            icon={Type}
            title="Detector de Fonte"
            description="Identifique fontes a partir de imagens"
            custo="Grátis"
            onClick={() => setPaginaAtiva('detector-fonte')}
          />
          {user?.role !== 'admin' && (
            <ToolCard
              icon={CreditCard}
              title="Assinar Plano"
              description="Compre créditos via PIX e desbloqueie mais recursos"
              custo="A partir R$ 129/mês"
              onClick={() => setModalAberto('planos')}
            />
          )}
          {user?.role === 'admin' && (
            <ToolCard
              icon={Settings}
              title="Configurações"
              description="Status das APIs e custos"
              custo=""
              onClick={() => setPaginaAtiva('config')}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function ToolCard({
  icon: Icon,
  title,
  description,
  custo,
  onClick,
}: {
  icon: any
  title: string
  description: string
  custo: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 text-left hover:border-orvya-cyan-500/50 hover:bg-zinc-800/50 transition-all group"
    >
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-lg bg-orvya-cyan-500/10 flex items-center justify-center group-hover:bg-orvya-cyan-500/20 transition-colors">
          <Icon className="w-5 h-5 text-orvya-cyan-400" />
        </div>
        <div>
          <h3 className="font-medium text-sm">{title}</h3>
          {custo && <span className="text-[10px] text-zinc-500">{custo}</span>}
        </div>
      </div>
      <p className="text-xs text-zinc-400">{description}</p>
    </button>
  )
}

// ============================================================
// PÁGINA: UPSCALER
// ============================================================
function PaginaUpscaler({
  user,
  imagem,
  setImagem,
  setErro,
}: {
  user: any
  imagem: string | null
  setImagem: (i: string | null) => void
  setErro: (e: string | null) => void
}) {
  const [processando, setProcessando] = useState(false)
  const [resultado, setResultado] = useState<string | null>(null)
  const [progresso, setProgresso] = useState(0)

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = (e) => {
      setImagem(e.target?.result as string)
      setResultado(null)
    }
    reader.readAsDataURL(file)
  }

  const executar = async () => {
    if (!imagem) return
    setProcessando(true)
    setProgresso(20)
    setErro(null)
    try {
      // Chama API de upscale
      const res = await fetch('/api/upscale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData: imagem, scale: 2 }),
      })
      const data = await res.json()
      if (res.ok) {
        setResultado(data.upscaledImage)
        setProgresso(100)
      } else {
        setErro(data.detalhe || data.error || 'Erro no upscale')
      }
    } catch (e) {
      setErro('Erro de conexão')
    } finally {
      setProcessando(false)
      setTimeout(() => setProgresso(0), 2000)
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="text-center">
          <Maximize2 className="w-12 h-12 mx-auto text-orvya-cyan-500 mb-3" />
          <h2 className="text-2xl font-bold mb-1">Upscaler IA</h2>
          <p className="text-sm text-zinc-400">
            Aumente resolução da imagem até 4x com Real-ESRGAN
          </p>
          <p className="text-xs text-zinc-500 mt-1">Custo: 1 crédito · ~$0.006/imagem</p>
        </div>

        {/* Upload */}
        {!imagem && (
          <div
            className="border-2 border-dashed border-zinc-700 rounded-lg p-12 text-center hover:border-orvya-cyan-500/50 transition-colors"
            onDrop={(e) => {
              e.preventDefault()
              const file = e.dataTransfer.files[0]
              if (file) handleFile(file)
            }}
            onDragOver={(e) => e.preventDefault()}
          >
            <Upload className="w-10 h-10 mx-auto mb-3 text-zinc-500" />
            <p className="text-zinc-300 mb-2">Arraste uma imagem aqui</p>
            <p className="text-xs text-zinc-500 mb-4">ou clique para selecionar · Ctrl+V</p>
            <Button
              onClick={() => {
                const input = document.createElement('input')
                input.type = 'file'
                input.accept = 'image/*'
                input.onchange = (e) => {
                  const file = (e.target as HTMLInputElement).files?.[0]
                  if (file) handleFile(file)
                }
                input.click()
              }}
              className="bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white"
            >
              Selecionar imagem
            </Button>
          </div>
        )}

        {/* Preview original */}
        {imagem && !resultado && (
          <div className="space-y-4">
            <div className="bg-zinc-900 rounded-lg p-4 flex items-center justify-center min-h-[300px]">
              <img src={imagem} alt="Original" className="max-w-full max-h-[400px] object-contain" />
            </div>
            <Button
              onClick={executar}
              disabled={processando}
              className="w-full h-12 bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white font-bold"
            >
              {processando ? 'Processando...' : 'AUMENTAR RESOLUÇÃO (1 crédito)'}
            </Button>
            {processando && (
              <Progress value={progresso} className="h-1" />
            )}
          </div>
        )}

        {/* Resultado */}
        {resultado && (
          <div className="space-y-4">
            <div className="bg-zinc-900 rounded-lg p-4 flex items-center justify-center min-h-[300px]">
              <img src={resultado} alt="Upscaled" className="max-w-full max-h-[400px] object-contain" />
            </div>
            <div className="flex gap-2">
              <a
                href={resultado}
                download="upscaled.png"
                className="flex-1"
              >
                <Button className="w-full bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white">
                  <Download className="w-4 h-4 mr-2" />
                  Baixar PNG
                </Button>
              </a>
              <Button
                onClick={() => {
                  setImagem(null)
                  setResultado(null)
                }}
                variant="outline"
                className="border-zinc-700"
              >
                Nova imagem
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ============================================================
// PÁGINA: DETECTOR DE FONTE
// ============================================================
function PaginaDetectorFonte({
  imagem,
  setImagem,
  detectarFonte,
  authLoading,
  authErro,
  modalFonte,
  setModalFonte,
}: {
  imagem: string | null
  setImagem: (i: string | null) => void
  detectarFonte: () => void
  authLoading: boolean
  authErro: string | null
  modalFonte: any
  setModalFonte: (m: any) => void
}) {
  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = (e) => setImagem(e.target?.result as string)
    reader.readAsDataURL(file)
  }

  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="text-center">
          <Type className="w-12 h-12 mx-auto text-orvya-cyan-500 mb-3" />
          <h2 className="text-2xl font-bold mb-1">Detector de Fonte</h2>
          <p className="text-sm text-zinc-400">
            Identifique fontes a partir de imagens. WhatFontIs API (200 grátis/dia)
          </p>
        </div>

        {/* Upload */}
        {!imagem && (
          <div
            className="border-2 border-dashed border-zinc-700 rounded-lg p-12 text-center hover:border-orvya-cyan-500/50 transition-colors"
            onDrop={(e) => {
              e.preventDefault()
              const file = e.dataTransfer.files[0]
              if (file) handleFile(file)
            }}
            onDragOver={(e) => e.preventDefault()}
          >
            <Search className="w-10 h-10 mx-auto mb-3 text-zinc-500" />
            <p className="text-zinc-300 mb-2">Cole aqui um print da fonte</p>
            <p className="text-xs text-zinc-500 mb-4">PNG, JPG ou WebP · máx 10MB · Ctrl+V</p>
            <Button
              onClick={() => {
                const input = document.createElement('input')
                input.type = 'file'
                input.accept = 'image/*'
                input.onchange = (e) => {
                  const file = (e.target as HTMLInputElement).files?.[0]
                  if (file) handleFile(file)
                }
                input.click()
              }}
              className="bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white"
            >
              Escolher imagem
            </Button>
          </div>
        )}

        {/* Preview + detectar */}
        {imagem && (
          <div className="space-y-4">
            <div className="bg-zinc-900 rounded-lg p-4 flex items-center justify-center min-h-[200px]">
              <img src={imagem} alt="Fonte" className="max-w-full max-h-[300px] object-contain" />
            </div>
            <Button
              onClick={detectarFonte}
              disabled={authLoading}
              className="w-full h-12 bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white font-bold"
            >
              {authLoading ? 'Detectando...' : 'DETECTAR FONTE'}
            </Button>
            {authErro && (
              <div className="text-red-400 text-sm bg-red-950/30 border border-red-800/50 rounded p-3">
                {authErro}
              </div>
            )}

            {/* Resultado inline */}
            {modalFonte && modalFonte.matches && (
              <div className="space-y-2">
                <h3 className="text-sm font-medium">
                  {modalFonte.totalFound} fontes encontradas:
                </h3>
                {modalFonte.matches.map((match: any, i: number) => (
                  <div
                    key={i}
                    className={`p-3 rounded border ${
                      i === 0
                        ? 'bg-orvya-cyan-500/10 border-orvya-cyan-500'
                        : 'bg-zinc-800 border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        {i === 0 && (
                          <Badge className="bg-orvya-cyan-500 text-white text-[9px]">
                            MELHOR MATCH
                          </Badge>
                        )}
                        <span className="text-sm font-medium">{match.name}</span>
                        {match.free && (
                          <Badge className="bg-green-500/20 text-green-300 border-green-500/30 text-[9px]">
                            Grátis
                          </Badge>
                        )}
                      </div>
                      <span className="text-xs text-zinc-400">{match.similarity}%</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-zinc-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-orvya-cyan-500 rounded-full"
                          style={{ width: `${match.similarity}%` }}
                        />
                      </div>
                      {match.downloadUrl && (
                        <a
                          href={match.downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-orvya-cyan-400 hover:text-orvya-cyan-300"
                        >
                          Download
                        </a>
                      )}
                    </div>
                  </div>
                ))}
                <Button
                  onClick={() => {
                    setImagem(null)
                    setModalFonte(null)
                  }}
                  variant="outline"
                  className="w-full border-zinc-700"
                >
                  Nova imagem
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ============================================================
// PÁGINA: PLANOS
// ============================================================
function PaginaPlanos({
  user,
  planos,
  comprarPlano,
  authLoading,
  authErro,
  setModalAberto,
}: {
  user: any
  planos: any[]
  comprarPlano: (id: string) => void
  authLoading: boolean
  authErro: string | null
  setModalAberto: (m: any) => void
}) {
  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center">
          <CreditCard className="w-12 h-12 mx-auto text-orvya-cyan-500 mb-3" />
          <h2 className="text-2xl font-bold mb-1">Planos & Créditos</h2>
          <p className="text-sm text-zinc-400">
            Pague via PIX · Créditos nunca expiram
          </p>
        </div>

        {!user && (
          <div className="bg-orvya-navy-900/30 border border-orvya-navy-700/50 rounded-lg p-4 text-center">
            <p className="text-orvya-cyan-200 text-sm mb-3">
              Faça login para comprar créditos
            </p>
            <Button
              onClick={() => setModalAberto('login')}
              className="bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white"
            >
              Entrar / Criar conta
            </Button>
          </div>
        )}

        {authErro && (
          <div className="text-red-400 text-sm bg-red-950/30 border border-red-800/50 rounded p-3">
            {authErro}
          </div>
        )}

        {/* Grid de planos */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {planos.map((plano) => (
            <div
              key={plano.id}
              className={`border rounded-lg p-5 flex flex-col ${
                plano.tipo === 'mensal' || plano.tipo === 'anual'
                  ? 'border-orvya-cyan-500/40 bg-orvya-cyan-500/5'
                  : 'border-zinc-700 bg-zinc-900'
              }`}
            >
              <h3 className="font-bold text-lg mb-1">{plano.nome}</h3>
              <p className="text-xs text-zinc-400 mb-3">{plano.descricao}</p>
              <div className="text-3xl font-bold text-orvya-cyan-400 mb-1">
                {plano.valorFormatado}
              </div>
              {plano.precoPorImagem && (
                <div className="text-xs text-zinc-500 mb-3">
                  {plano.precoPorImagem} por imagem
                </div>
              )}
              {plano.bonus && (
                <Badge className="bg-orvya-cyan-500/20 text-orvya-cyan-300 border-orvya-cyan-500/30 text-[10px] mb-3 w-fit">
                  {plano.bonus}
                </Badge>
              )}
              <Button
                onClick={() => comprarPlano(plano.id)}
                disabled={!user || authLoading}
                className="w-full mt-auto bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white disabled:opacity-50"
              >
                Comprar via PIX
              </Button>
            </div>
          ))}
        </div>

        {/* Info de custos */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 text-xs text-zinc-400">
          <h3 className="text-sm font-medium text-zinc-200 mb-2">
            Como funciona a cobrança
          </h3>
          <ul className="space-y-1 list-disc list-inside">
            <li>1 crédito = R$ 1,00 = 1 imagem vetorizada</li>
            <li>Custo real das APIs: R$ 0,58 por imagem</li>
            <li>Margem de lucro: 30% (R$ 0,25 por imagem)</li>
            <li>Pacotes avulsos têm desconto por volume</li>
            <li>Planos mensal/anual = vetorizações ilimitadas</li>
            <li>Pagamento via PIX (comprovante automático)</li>
          </ul>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// PÁGINA: CONFIG
// ============================================================
function PaginaConfig({ provedoresStatus, user }: { provedoresStatus: any; user: any }) {
  const isAdmin = user?.role === 'admin'
  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="text-center">
          <Settings className="w-12 h-12 mx-auto text-orvya-cyan-500 mb-3" />
          <h2 className="text-2xl font-bold mb-1">Configurações</h2>
          <p className="text-sm text-zinc-400">
            {isAdmin ? 'Status das APIs e custos por imagem' : 'Preferências da conta'}
          </p>
        </div>

        {/* Status dos provedores - SÓ ADMIN vê */}
        {isAdmin && provedoresStatus && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
            <h3 className="text-sm font-medium mb-3">Provedores de IA (visível só para admin)</h3>
            <div className="space-y-2">
              {Object.entries(provedoresStatus).map(([key, prov]: [string, any]) => (
                <div key={key} className="flex items-center justify-between p-3 bg-zinc-800/50 rounded">
                  <div>
                    <div className="text-sm font-medium">{prov.nome}</div>
                    <div className="text-xs text-zinc-500">{prov.descricao}</div>
                  </div>
                  <div className="text-right">
                    <div className={prov.configurado || prov.disponivel ? 'text-green-400 text-xs' : 'text-zinc-500 text-xs'}>
                      {prov.configurado ? '✓ Configurado' : prov.disponivel ? '✓ Disponível' : 'Não configurado'}
                    </div>
                    <div className="text-xs text-zinc-500">{prov.custo}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Análise de custos - SÓ ADMIN vê */}
        {isAdmin && provedoresStatus && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
            <h3 className="text-sm font-medium mb-3">Análise de Custos (margem 30%)</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-zinc-800/50 rounded p-2">
                <div className="text-zinc-500">Custo/imagem</div>
                <div className="text-lg font-bold text-zinc-200">R$ 0,58</div>
              </div>
              <div className="bg-zinc-800/50 rounded p-2">
                <div className="text-zinc-500">Preço cliente</div>
                <div className="text-lg font-bold text-orvya-cyan-400">R$ 1,00</div>
              </div>
              <div className="bg-zinc-800/50 rounded p-2">
                <div className="text-zinc-500">Lucro/imagem</div>
                <div className="text-lg font-bold text-green-400">R$ 0,25</div>
              </div>
              <div className="bg-zinc-800/50 rounded p-2">
                <div className="text-zinc-500">Margem</div>
                <div className="text-lg font-bold text-green-400">30%</div>
              </div>
            </div>
          </div>
        )}

        {/* Info da conta - todos veem */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <h3 className="text-sm font-medium mb-3">Sua conta</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-400">Email:</span>
              <span>{user?.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Plano:</span>
              <span className="text-orvya-cyan-400">{user?.plano || 'free'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Créditos:</span>
              <span className="text-orvya-cyan-400">{user?.credits || 0}</span>
            </div>
            {user?.planoAte && (
              <div className="flex justify-between">
                <span className="text-zinc-400">Plano até:</span>
                <span>{new Date(user.planoAte).toLocaleDateString('pt-BR')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Instruções de configuração - SÓ ADMIN vê */}
        {isAdmin && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <h3 className="text-sm font-medium mb-3">Como configurar APIs (só admin)</h3>
          <div className="space-y-3 text-xs text-zinc-400">
            <div>
              <strong className="text-zinc-200">ORVYA VETORIZADOR</strong> (já configurado)
              <br />Estado da arte em vetorização. Sua chave API já está ativa.
            </div>
            <div>
              <strong className="text-zinc-200">WhatFontIs</strong> (já configurado)
              <br />Detecção de fonte. 200 grátis/dia.
            </div>
            <div>
              <strong className="text-zinc-200">Replicate</strong> (já configurado)
              <br />Real-ESRGAN upscale + Recraft vetorização.
            </div>
            <div>
              <strong className="text-zinc-200">Bria</strong> (já configurado)
              <br />Remover fundo, gerar background, erase, increase resolution.
            </div>
            <div>
              <strong className="text-zinc-200">OpenAI</strong> (já configurado)
              <br />GPT-4o-mini para análise de imagem e detecção de fonte.
            </div>
            <div>
              <strong className="text-zinc-200">PIX</strong> (já configurado)
              <br />CPF: 08279029486
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  )
}

// ============================================================
// LANDING PAGE (página inicial pública - sem login)
// ============================================================
function LandingPage({ onLogin, onRegistro }: { onLogin: () => void; onRegistro: () => void }) {
  return (
    <div className="flex-1 overflow-y-auto">
      {/* Hero */}
      <section className="relative py-20 px-8 text-center">
        <div className="max-w-3xl mx-auto">
          <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-orvya-cyan-500 flex items-center justify-center">
            <Sparkles className="w-12 h-12 text-white" />
          </div>
          <h1 className="text-5xl font-bold mb-4">
            ORVYA <span className="text-orvya-cyan-500">VECTORIZER</span>
          </h1>
          <p className="text-xl text-zinc-400 mb-8">
            Transforme imagens geradas por IA em vetores editáveis de alta qualidade.
            Separe elementos por camadas, detecte fontes, melhore resolução — tudo em um só lugar.
          </p>
          <div className="flex gap-3 justify-center">
            <Button
              onClick={onRegistro}
              size="lg"
              className="bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white text-base h-12 px-8"
            >
              Começar grátis
            </Button>
            <Button
              onClick={onLogin}
              size="lg"
              variant="outline"
              className="border-zinc-700 text-zinc-300 text-base h-12 px-8"
            >
              Entrar
            </Button>
          </div>
          <p className="text-xs text-zinc-500 mt-4">
            5 créditos grátis ao criar conta · Sem cartão necessário
          </p>
        </div>
      </section>

      {/* Serviços */}
      <section className="py-16 px-8 bg-zinc-900/50">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">Serviços</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: Wand2, title: 'Vetorizador', desc: 'Converta imagens em SVG com curvas suaves e cores uniformes. Cada cor vira uma camada separada.' },
              { icon: Scissors, title: 'Extrator', desc: 'Pipeline completo: melhorar imagem → analisar elementos → remover fundo → vetorizar.' },
              { icon: Maximize2, title: 'Upscaler', desc: 'Aumente a resolução da imagem até 4x com IA. Ideal para impressão em alta qualidade.' },
              { icon: Type, title: 'Detector de Fonte', desc: 'Identifique a fonte usada em qualquer logo ou imagem. Encontre alternativas gratuitas.' },
              { icon: Layers, title: 'Separação por Camadas', desc: 'Cada elemento da imagem vira um arquivo separado. Frente, costas, manga, logo — tudo isolado.' },
              { icon: FileText, title: 'Export PDF/AI', desc: 'Exporte em SVG, PDF e AI. Compatível com CorelDRAW e Adobe Illustrator.' },
            ].map((s, i) => {
              const Icon = s.icon
              return (
                <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                  <div className="w-12 h-12 rounded-lg bg-orvya-cyan-500/10 flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6 text-orvya-cyan-400" />
                  </div>
                  <h3 className="font-bold text-lg mb-2">{s.title}</h3>
                  <p className="text-sm text-zinc-400">{s.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section className="py-16 px-8">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-12">Como funciona</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              { num: '1', title: 'Upload', desc: 'Arraste sua imagem ou cole com Ctrl+V' },
              { num: '2', title: 'Escolha', desc: 'Selecione vetorizar, extrair ou upscale' },
              { num: '3', title: 'Processa', desc: 'IA processa em segundos' },
              { num: '4', title: 'Baixe', desc: 'SVG, PDF ou AI com camadas separadas' },
            ].map((step) => (
              <div key={step.num} className="text-center">
                <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-orvya-cyan-500 flex items-center justify-center text-white font-bold text-lg">
                  {step.num}
                </div>
                <h3 className="font-medium mb-1">{step.title}</h3>
                <p className="text-xs text-zinc-400">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Preços */}
      <section className="py-16 px-8 bg-zinc-900/50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">Escolha seu plano</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { nome: 'Basic', preco: 'R$ 129', periodo: '/mês', creditos: '3.500 créditos', desc: '≈ 50 peças', custo: 'R$ 2,58/peça', destaque: false },
              { nome: 'Designer', preco: 'R$ 199', periodo: '/mês', creditos: '7.700 créditos', desc: '≈ 110 peças', custo: 'R$ 1,81/peça', destaque: true, desconto: '-10%' },
              { nome: 'Pro', preco: 'R$ 309', periodo: '/mês', creditos: '12.600 créditos', desc: '≈ 180 peças', custo: 'R$ 1,72/peça', destaque: false },
              { nome: 'Studio', preco: 'R$ 549', periodo: '/mês', creditos: '28.000 créditos', desc: '≈ 400 peças', custo: 'R$ 1,37/peça', destaque: false },
              { nome: 'Fábrica', preco: 'R$ 1.197', periodo: '/mês', creditos: '70.000 créditos', desc: '≈ 1000 peças', custo: 'R$ 1,20/peça', destaque: false },
            ].map((p, i) => (
              <div
                key={i}
                className={`border rounded-lg p-4 text-center flex flex-col ${
                  p.destaque ? 'border-orvya-cyan-500 bg-orvya-cyan-500/5' : 'border-zinc-700 bg-zinc-900'
                }`}
              >
                {p.destaque && (
                  <Badge className="bg-orvya-cyan-500 text-white mb-2 w-fit mx-auto">Mais popular</Badge>
                )}
                {p.desconto && !p.destaque && (
                  <Badge className="bg-green-500/20 text-green-300 border-green-500/30 mb-2 w-fit mx-auto">{p.desconto}</Badge>
                )}
                <h3 className="font-bold text-base mb-1">{p.nome}</h3>
                <div className="text-2xl font-bold text-orvya-cyan-400 mb-0.5">
                  {p.preco}<span className="text-sm text-zinc-500">{p.periodo}</span>
                </div>
                <div className="text-xs text-zinc-300 mb-1">{p.creditos}</div>
                <div className="text-[10px] text-zinc-500 mb-1">{p.desc}</div>
                <div className="text-[10px] text-green-400 mb-3">{p.custo}</div>
                <Button
                  onClick={onRegistro}
                  size="sm"
                  className={`mt-auto ${p.destaque ? 'bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white' : 'bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100'}`}
                >
                  Assinar
                </Button>
              </div>
            ))}
          </div>
          <div className="text-center mt-8">
            <p className="text-xs text-zinc-500 mb-4">
              Todos os planos incluem: Vetorizador · Extrator · Upscaler · Detector de Fonte · Reconstruir IA
            </p>
            <Button
              onClick={onRegistro}
              size="lg"
              className="bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white text-base h-12 px-8"
            >
              Começar agora
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-8 border-t border-zinc-800 text-center text-xs text-zinc-500">
        <p>© 2026 ORVYA VECTORIZER · Pagamento via PIX · Compatível com CorelDRAW e Illustrator</p>
      </footer>
    </div>
  )
}

// ============================================================
// PÁGINA: ADMIN (área do administrador)
// ============================================================
function PaginaAdmin({ user }: { user: any }) {
  const [stats, setStats] = useState<any>(null)
  const [clients, setClients] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [addCreditClient, setAddCreditClient] = useState<string | null>(null)
  const [creditosToAdd, setCreditosToAdd] = useState(10)
  const [provedoresStatus, setProvedoresStatus] = useState<any>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    Promise.all([
      fetch('/api/admin/stats').then((r) => r.json()),
      fetch('/api/admin/clients').then((r) => r.json()),
      fetch('/api/status-provedores').then((r) => r.json()),
    ])
      .then(([s, c, p]) => {
        if (s.resumo) setStats(s)
        if (c.clients) setClients(c.clients)
        if (p.provedores) setProvedoresStatus(p.provedores)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [refreshKey])

  const adicionarCreditos = async (userId: string) => {
    try {
      const res = await fetch('/api/admin/add-credits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, creditos: creditosToAdd }),
      })
      if (res.ok) {
        setAddCreditClient(null)
        setRefreshKey((k) => k + 1)
      }
    } catch {}
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-zinc-700 border-t-orvya-cyan-500 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h2 className="text-2xl font-bold mb-1">Área do Administrador</h2>
          <p className="text-sm text-zinc-400">Clientes, lucros, gastos com IA e configurações</p>
        </div>

        {/* Cards de resumo */}
        {stats?.resumo && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
              <div className="text-xs text-zinc-500 mb-1">Clientes</div>
              <div className="text-2xl font-bold text-zinc-100">{stats.resumo.totalClients}</div>
            </div>
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
              <div className="text-xs text-zinc-500 mb-1">Receita Total</div>
              <div className="text-2xl font-bold text-green-400">
                R$ {stats.resumo.receitaTotalReais.toFixed(2)}
              </div>
            </div>
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
              <div className="text-xs text-zinc-500 mb-1">Gasto com IA</div>
              <div className="text-2xl font-bold text-red-400">
                R$ {stats.resumo.custoEstimadoAPIs.toFixed(2)}
              </div>
            </div>
            <div className="bg-zinc-900 border border-orvya-cyan-500/30 rounded-lg p-4 bg-orvya-cyan-500/5">
              <div className="text-xs text-zinc-500 mb-1">Lucro Líquido</div>
              <div className="text-2xl font-bold text-orvya-cyan-400">
                R$ {stats.resumo.lucroEstimado.toFixed(2)}
              </div>
              <div className="text-xs text-green-400">{stats.resumo.margem}% margem</div>
            </div>
          </div>
        )}

        {/* Gráfico de barras: Receita vs Gasto vs Lucro */}
        {stats?.resumo && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
            <h3 className="text-sm font-medium mb-4">Receita vs Gasto IA vs Lucro</h3>
            <div className="space-y-3">
              {[
                { label: 'Receita', valor: stats.resumo.receitaTotalReais, cor: 'bg-green-500', texto: 'text-green-400' },
                { label: 'Gasto IA', valor: stats.resumo.custoEstimadoAPIs, cor: 'bg-red-500', texto: 'text-red-400' },
                { label: 'Lucro', valor: stats.resumo.lucroEstimado, cor: 'bg-orvya-cyan-500', texto: 'text-orvya-cyan-400' },
              ].map((item) => {
                const maxVal = Math.max(stats.resumo.receitaTotalReais, 1)
                const pct = (item.valor / maxVal) * 100
                return (
                  <div key={item.label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-400">{item.label}</span>
                      <span className={item.texto}>R$ {item.valor.toFixed(2)}</span>
                    </div>
                    <div className="h-4 bg-zinc-800 rounded-full overflow-hidden">
                      <div className={`h-full ${item.cor} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Créditos vendidos vs usados */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
            <h3 className="text-sm font-medium mb-2">Créditos vendidos</h3>
            <div className="text-3xl font-bold text-orvya-cyan-400">{stats?.resumo?.creditosVendidos || 0}</div>
            <div className="h-2 bg-zinc-800 rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-orvya-cyan-500 rounded-full" style={{ width: `${Math.min(((stats?.resumo?.creditosVendidos || 0) / Math.max(stats?.resumo?.creditosVendidos || 1, 1)) * 100, 100)}%` }} />
            </div>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
            <h3 className="text-sm font-medium mb-2">Créditos usados</h3>
            <div className="text-3xl font-bold text-blue-400">{stats?.resumo?.creditosUsados || 0}</div>
            <div className="h-2 bg-zinc-800 rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-blue-500 rounded-full" style={{ width: `${Math.min(((stats?.resumo?.creditosUsados || 0) / Math.max(stats?.resumo?.creditosVendidos || 1, 1)) * 100, 100)}%` }} />
            </div>
          </div>
        </div>

        {/* Clientes por plano */}
        {stats?.clientsPorPlano && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
            <h3 className="text-sm font-medium mb-3">Clientes por plano</h3>
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-zinc-800/50 rounded p-3 text-center">
                <div className="text-2xl font-bold">{stats.clientsPorPlano.free}</div>
                <div className="text-xs text-zinc-500">Free</div>
              </div>
              <div className="bg-zinc-800/50 rounded p-3 text-center">
                <div className="text-2xl font-bold text-orvya-cyan-400">{stats.clientsPorPlano.mensal}</div>
                <div className="text-xs text-zinc-500">Mensal</div>
              </div>
              <div className="bg-zinc-800/50 rounded p-3 text-center">
                <div className="text-2xl font-bold text-green-400">{stats.clientsPorPlano.anual}</div>
                <div className="text-xs text-zinc-500">Anual</div>
              </div>
            </div>
          </div>
        )}

        {/* Status das APIs (só admin vê) */}
        {provedoresStatus && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
            <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-orvya-cyan-500" />
              Status das APIs de IA
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {Object.entries(provedoresStatus).map(([key, prov]: [string, any]) => (
                <div key={key} className="flex items-center justify-between p-2 bg-zinc-800/50 rounded">
                  <span className="text-zinc-400">{prov.nome}</span>
                  <div className="text-right">
                    <div className={prov.configurado || prov.disponivel ? 'text-green-400' : 'text-red-400'}>
                      {prov.configurado ? '✓ Configurado' : prov.disponivel ? '✓ Disponível' : '✗ Não configurado'}
                    </div>
                    <div className="text-[10px] text-zinc-500">{prov.custo}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tabela de clientes com adicionar créditos */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <h3 className="text-sm font-medium mb-3">
            Clientes cadastrados ({clients.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-zinc-500 border-b border-zinc-800">
                  <th className="pb-2 pr-3">Email</th>
                  <th className="pb-2 pr-3">Plano</th>
                  <th className="pb-2 pr-3">Créditos</th>
                  <th className="pb-2 pr-3">Usados</th>
                  <th className="pb-2 pr-3">Gasto</th>
                  <th className="pb-2 pr-3">Cadastro</th>
                  <th className="pb-2">Ações</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c.id} className="border-b border-zinc-800/50">
                    <td className="py-2 pr-3 text-zinc-300">{c.email}</td>
                    <td className="py-2 pr-3">
                      <Badge className={c.plano === 'mensal' || c.plano === 'anual' ? 'bg-orvya-cyan-500/20 text-orvya-cyan-300 border-orvya-cyan-500/30' : 'bg-zinc-700 text-zinc-400'}>
                        {c.plano}
                      </Badge>
                    </td>
                    <td className="py-2 pr-3 text-orvya-cyan-400">{c.credits}</td>
                    <td className="py-2 pr-3 text-blue-400">{c.totalUsado}</td>
                    <td className="py-2 pr-3 text-green-400">R$ {c.totalGastoReais.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-zinc-500">{new Date(c.createdAt).toLocaleDateString('pt-BR')}</td>
                    <td className="py-2">
                      {addCreditClient === c.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            value={creditosToAdd}
                            onChange={(e) => setCreditosToAdd(parseInt(e.target.value) || 0)}
                            className="w-16 bg-zinc-800 border border-zinc-700 rounded px-1 py-0.5 text-zinc-100 text-xs"
                          />
                          <button onClick={() => adicionarCreditos(c.id)} className="text-green-400 hover:text-green-300">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => setAddCreditClient(null)} className="text-red-400 hover:text-red-300">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setAddCreditClient(c.id); setCreditosToAdd(10) }}
                          className="text-orvya-cyan-400 hover:text-orvya-cyan-300 text-[10px]"
                        >
                          + Créditos
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Configuração de APIs (editar pelo browser) */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <h3 className="text-sm font-medium mb-3">Configuração das APIs</h3>
          <p className="text-xs text-zinc-500 mb-3">
            Para alterar as chaves das APIs, edite o arquivo <code className="text-orvya-cyan-400">.env.local</code> no servidor e reinicie.
            Abaixo o status atual:
          </p>
          <div className="space-y-2">
            {[
              { key: 'VECTORIZER_AI_API_ID', label: 'ORVYA VETORIZADOR - API ID', value: 'vkilvrpkd...' },
              { key: 'VECTORIZER_AI_API_SECRET', label: 'ORVYA VETORIZADOR - API Secret', value: 'qmt04fv8...' },
              { key: 'WHATFONTIS_API_KEY', label: 'WhatFontIs - Detecção de Fonte', value: 'wfi_mcp_...' },
              { key: 'REPLICATE_API_TOKEN', label: 'Replicate - Upscale + Recraft', value: 'r8_HR4II...' },
              { key: 'BRIA_API_KEY', label: 'Bria - Remover Fundo + Background', value: '7bad7585...' },
              { key: 'OPENAI_API_KEY', label: 'OpenAI - Análise de Imagem', value: 'sk-proj-...' },
              { key: 'PIX_KEY', label: 'PIX - Chave (CPF)', value: '08279029486' },
            ].map((api) => (
              <div key={api.key} className="flex items-center justify-between p-2 bg-zinc-800/50 rounded">
                <div>
                  <div className="text-xs text-zinc-300">{api.label}</div>
                  <div className="text-[10px] text-zinc-600 font-mono">{api.value}</div>
                </div>
                <Badge className="bg-green-500/20 text-green-300 border-green-500/30 text-[9px]">
                  ✓ Configurado
                </Badge>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// PÁGINA: RECONSTRUIR IA (preview individual de cada etapa)
// ============================================================
// Dispara download de um Blob de forma compatível com iframes/navegadores (anexa o link ao DOM e adia o revoke)
function baixarBlob(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }, 1000)
}

function PaginaReconstruir({ user, setModalAberto }: { user: any; setModalAberto: (m: any) => void }) {
  const [imagem, setImagem] = useState<string | null>(null)
  const [nomeArquivo, setNomeArquivo] = useState('')
  const [imagemOriginal, setImagemOriginal] = useState<string | null>(null)
  const [processando, setProcessando] = useState<string | null>(null)
  const [resultado, setResultado] = useState<any>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [step, setStep] = useState<'upload' | 'editar' | 'vetorizar' | 'resultado'>('upload')
  // Previews individuais
  const [previewMelhorar, setPreviewMelhorar] = useState<string | null>(null)
  const [previewCorrigir, setPreviewCorrigir] = useState<string | null>(null)
  const [previewExpandir, setPreviewExpandir] = useState<string | null>(null)
  const [previewRemoverFundo, setPreviewRemoverFundo] = useState<string | null>(null)
  const [previewFrontal, setPreviewFrontal] = useState<string | null>(null)
  const [previewFlat, setPreviewFlat] = useState<string | null>(null)

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) return
    setErro(null)
    setNomeArquivo(file.name)
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = e.target?.result as string
      setImagem(img)
      setImagemOriginal(img)
      setStep('editar')
    }
    reader.readAsDataURL(file)
  }

  // Aplica uma edição individual e mostra preview
  const aplicarEdicao = async (operacao: string) => {
    if (!imagem) return
    setProcessando(operacao)
    setErro(null)
    try {
      const res = await fetch('/api/editar-imagem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData: imagem, operacao }),
      })
      const data = await res.json()
      if (res.ok && data.editedImage) {
        // Atualiza o preview específico
        switch (operacao) {
          case 'melhorar': setPreviewMelhorar(data.editedImage); break
          case 'corrigir': setPreviewCorrigir(data.editedImage); break
          case 'expandir': setPreviewExpandir(data.editedImage); break
          case 'remover_fundo': setPreviewRemoverFundo(data.editedImage); break
          case 'imaginar_frontal': setPreviewFrontal(data.editedImage); break
          case 'imaginar_flat': setPreviewFlat(data.editedImage); break
        }
        // Atualiza imagem principal para a editada
        setImagem(data.editedImage)
      } else {
        setErro(data.detalhe || data.error || 'Erro')
      }
    } catch {
      setErro('Erro de conexão')
    } finally {
      setProcessando(null)
    }
  }

  // Vetorizar a imagem atual (após edições)
  const vetorizar = async () => {
    if (!imagem || !user) {
      if (!user) setModalAberto('login')
      return
    }
    setProcessando('vetorizar')
    setErro(null)
    try {
      const res = await fetch('/api/reconstruir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: imagem,
          options: { modo: 'preview', vetorizar: true },
        }),
      })
      const data = await res.json()
      if (res.ok) {
        setResultado(data)
        setStep('resultado')
      } else {
        if (data.needsPayment) setModalAberto('login')
        setErro(data.detalhe || data.error || 'Erro')
      }
    } catch {
      setErro('Erro de conexão')
    } finally {
      setProcessando(null)
    }
  }

  // Aprovar e converter em alta resolução
  const aprovarEConverter = async () => {
    if (!imagem || !user) return
    setProcessando('production')
    setErro(null)
    try {
      const res = await fetch('/api/reconstruir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: imagem,
          options: { modo: 'production', vetorizar: true },
        }),
      })
      const data = await res.json()
      if (res.ok) {
        setResultado(data)
      } else {
        if (data.needsPayment) setModalAberto('login')
        setErro(data.detalhe || data.error || 'Erro')
      }
    } catch {
      setErro('Erro de conexão')
    } finally {
      setProcessando(null)
    }
  }

  const reiniciar = () => {
    setImagem(null)
    setImagemOriginal(null)
    setNomeArquivo('')
    setResultado(null)
    setErro(null)
    setPreviewMelhorar(null)
    setPreviewCorrigir(null)
    setPreviewExpandir(null)
    setPreviewRemoverFundo(null)
    setPreviewFrontal(null)
    setPreviewFlat(null)
    setStep('upload')
  }

  const baixarSVG = () => {
    if (!resultado?.svg) return
    baixarBlob(new Blob([resultado.svg], { type: 'image/svg+xml;charset=utf-8' }), `${nomeArquivo.replace(/\.[^.]+$/, '') || 'imagem'}_flat_vector.svg`)
  }

  const baixarPDF = async () => {
    if (!resultado?.svg) return
    const { jsPDF } = await import('jspdf')
    const { svg2pdf } = await import('svg2pdf.js')
    const pdf = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' })
    const svgEl = new DOMParser().parseFromString(resultado.svg, 'image/svg+xml').documentElement
    await svg2pdf(svgEl, pdf, { x: 0, y: 0, width: 297, height: 210 })
    pdf.save(`${nomeArquivo.replace(/\.[^.]+$/, '')}_flat_vector.pdf`)
  }

  // Componente: Card de preview individual
  const PreviewCard = ({ titulo, operacao, preview, icon: Icon, desc }: {
    titulo: string
    operacao: string
    preview: string | null
    icon: any
    desc: string
  }) => (
    <div className="border border-zinc-700 rounded-lg overflow-hidden bg-zinc-900">
      <div className="flex items-center justify-between p-2 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-orvya-cyan-400" />
          <span className="text-xs font-medium text-zinc-200">{titulo}</span>
        </div>
        <button
          onClick={() => aplicarEdicao(operacao)}
          disabled={!!processando}
          className="text-[10px] px-2 py-0.5 rounded bg-orvya-cyan-500/20 text-orvya-cyan-300 border border-orvya-cyan-500/30 hover:bg-orvya-cyan-500/30 disabled:opacity-50"
        >
          {processando === operacao ? '⏳ Processando...' : '▶ Aplicar'}
        </button>
      </div>
      <div className="text-[9px] text-zinc-500 px-2 py-1 border-b border-zinc-800">{desc}</div>
      <div
        className="h-28 flex items-center justify-center overflow-hidden"
        style={{ background: preview ? 'repeating-conic-gradient(#1a1a1a 0% 25%, #2a2a2a 0% 50%) 50% / 8px 8px' : '#0a0a0a' }}
      >
        {preview ? (
          <img src={preview} alt={titulo} className="max-w-full max-h-full object-contain" />
        ) : (
          <span className="text-[10px] text-zinc-600">Aguardando...</span>
        )}
      </div>
      {preview && (
        <button
          onClick={() => { setImagem(preview) }}
          className="w-full text-[10px] py-1 bg-green-900/30 text-green-300 hover:bg-green-900/50 border-t border-zinc-800"
        >
          ✓ Usar esta versão
        </button>
      )}
    </div>
  )

  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center">
          <Sparkles className="w-12 h-12 mx-auto text-orvya-cyan-500 mb-3" />
          <h2 className="text-2xl font-bold mb-1">Reconstrução IA FLAT 2D VECTOR</h2>
          <p className="text-sm text-zinc-400">
            Melhore, corrija, expanda ou remova fundo. Veja o preview de cada etapa separadamente.
          </p>
        </div>

        {/* Step 1: Upload */}
        {step === 'upload' && !imagem && (
          <div
            className="border-2 border-dashed border-zinc-700 rounded-lg p-12 text-center hover:border-orvya-cyan-500/50 transition-colors cursor-pointer"
            onClick={() => {
              const input = document.createElement('input')
              input.type = 'file'
              input.accept = 'image/*'
              input.onchange = (e) => {
                const file = (e.target as HTMLInputElement).files?.[0]
                if (file) handleFile(file)
              }
              input.click()
            }}
          >
            <Upload className="w-10 h-10 mx-auto mb-3 text-zinc-500" />
            <p className="text-zinc-300 mb-2">Envie a imagem para reconstrução</p>
            <p className="text-xs text-zinc-500">PNG, JPG ou WebP · Ctrl+V</p>
          </div>
        )}

        {/* Step 2: Editar imagem com previews individuais */}
        {step === 'editar' && imagem && (
          <div className="space-y-4">
            {/* Imagem atual (principal) */}
            <div className="bg-zinc-900 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-zinc-400">Imagem atual</span>
                {imagemOriginal && imagem !== imagemOriginal && (
                  <button
                    onClick={() => { setImagem(imagemOriginal) }}
                    className="text-[10px] text-red-400 hover:text-red-300"
                  >
                    ↩ Voltar ao original
                  </button>
                )}
              </div>
              <div className="flex items-center justify-center min-h-[200px]">
                <img src={imagem} alt="Atual" className="max-w-full max-h-[250px] object-contain rounded" />
              </div>
              {nomeArquivo && <div className="text-center text-xs text-zinc-500 mt-2">{nomeArquivo}</div>}
            </div>

            {/* Grid de previews individuais */}
            <div>
              <h3 className="text-sm font-medium mb-3">Edições disponíveis (1 crédito cada)</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <PreviewCard
                  titulo="Melhorar qualidade"
                  operacao="melhorar"
                  preview={previewMelhorar}
                  icon={Maximize2}
                  desc="Upscale 4x com IA · melhora nitidez e detalhes"
                />
                <PreviewCard
                  titulo="Corrigir detalhes"
                  operacao="corrigir"
                  preview={previewCorrigir}
                  icon={Wand2}
                  desc="Reconstrói áreas danizadas · ajusta brilho"
                />
                <PreviewCard
                  titulo="Expandir imagem"
                  operacao="expandir"
                  preview={previewExpandir}
                  icon={Columns2}
                  desc="Estende bordas · cria espaço ao redor"
                />
                <PreviewCard
                  titulo="Remover fundo"
                  operacao="remover_fundo"
                  preview={previewRemoverFundo}
                  icon={Scissors}
                  desc="Isola o sujeito · fundo transparente"
                />
                <PreviewCard
                  titulo="Imaginar frontal"
                  operacao="imaginar_frontal"
                  preview={previewFrontal}
                  icon={Sparkles}
                  desc="Foto de lado → endireita + melhora"
                />
                <PreviewCard
                  titulo="Imaginar vetor flat"
                  operacao="imaginar_flat"
                  preview={previewFlat}
                  icon={Palette}
                  desc="Redesenha como vetor flat 2D · cores uniformes, sem gradiente"
                />
              </div>
            </div>

            {/* Box de erro */}
            {erro && (
              <div className="text-red-400 text-sm bg-red-950/30 border border-red-800/50 rounded p-3">
                {erro}
              </div>
            )}

            {/* Botões */}
            <div className="flex gap-2">
              <Button
                onClick={() => setStep('vetorizar')}
                disabled={!!processando}
                className="flex-1 h-12 bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white font-bold"
              >
                <Wand2 className="w-4 h-4 mr-2" />
                PRÓXIMO: VETORIZAR (FLAT 2D)
              </Button>
              <Button
                onClick={reiniciar}
                variant="outline"
                className="border border-zinc-700 text-zinc-400 h-12 px-4"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Vetorizar */}
        {step === 'vetorizar' && imagem && (
          <div className="space-y-4">
            {/* Preview da imagem que será vetorizada */}
            <div className="bg-zinc-900 rounded-lg p-4">
              <div className="text-xs text-zinc-400 mb-2">Imagem que será vetorizada:</div>
              <div className="flex items-center justify-center min-h-[200px]">
                <img src={imagem} alt="Para vetarizar" className="max-w-full max-h-[250px] object-contain rounded" />
              </div>
            </div>

            {/* Info FLAT 2D VECTOR */}
            <div className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-3">
              <div className="text-[10px] text-zinc-500 uppercase mb-1">Modo de vetorização</div>
              <div className="text-xs text-zinc-300">
                <strong>FLAT 2D VECTOR IA</strong> · Cores sólidas 100% opacas · Sem gradientes ·
                Sem sombras · Reconstrução inteligente · 4K · Fundo branco
              </div>
            </div>

            {/* Botões */}
            <div className="flex gap-2">
              <Button
                onClick={vetorizar}
                disabled={!!processando}
                className="flex-1 h-12 bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white font-bold"
              >
                {processando === 'vetorizar' ? (
                  <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />Gerando preview...</>
                ) : (
                  <><Wand2 className="w-4 h-4 mr-2" />VER PREVIEW DO VETOR (GRÁTIS)</>
                )}
              </Button>
              <Button
                onClick={() => setStep('editar')}
                variant="outline"
                className="border-zinc-700 text-zinc-300 h-12 px-4"
              >
                ← Voltar
              </Button>
              <Button
                onClick={reiniciar}
                variant="ghost"
                className="border border-zinc-700 text-zinc-400 h-12 px-4"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>

            {erro && (
              <div className="text-red-400 text-sm bg-red-950/30 border border-red-800/50 rounded p-3">
                {erro}
              </div>
            )}
          </div>
        )}

        {/* Step 4: Resultado da vetorização */}
        {step === 'resultado' && resultado && (
          <div className="space-y-4">
            {/* Preview do vetor */}
            {resultado.svg && (
              <div className="bg-zinc-900 rounded-lg p-4 flex items-center justify-center min-h-[300px]">
                <div
                  className="max-w-full max-h-[400px]"
                  dangerouslySetInnerHTML={{ __html: resultado.svg }}
                  style={{ background: '#FFFFFF', padding: '16px', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                />
              </div>
            )}

            {/* Estatísticas */}
            {resultado.stats && (
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-zinc-900 border border-zinc-800 rounded p-3 text-center">
                  <div className="text-2xl font-bold text-orvya-cyan-400">{resultado.stats.paths}</div>
                  <div className="text-[10px] text-zinc-500">Paths</div>
                </div>
                <div className="bg-zinc-900 border border-zinc-800 rounded p-3 text-center">
                  <div className="text-2xl font-bold text-blue-400">{resultado.stats.colors}</div>
                  <div className="text-[10px] text-zinc-500">Cores</div>
                </div>
                <div className="bg-zinc-900 border border-zinc-800 rounded p-3 text-center">
                  <div className="text-2xl font-bold text-green-400">{(resultado.duracaoMs / 1000).toFixed(1)}s</div>
                  <div className="text-[10px] text-zinc-500">Tempo</div>
                </div>
              </div>
            )}

            {/* Aprovar ou Reiniciar */}
            {resultado.modo === 'preview' ? (
              <div className="space-y-3">
                <div className="bg-orvya-navy-900/30 border border-orvya-navy-700/50 rounded-lg p-3 text-center">
                  <p className="text-sm text-orvya-cyan-200 mb-1">Preview do vetor gerado! Gostou?</p>
                  <p className="text-[10px] text-zinc-400">
                    Aprove para converter em alta resolução (5 créditos) ou reinicie
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={aprovarEConverter}
                    disabled={!!processando || !user}
                    className="flex-1 h-12 bg-green-600 hover:bg-green-700 text-white font-bold"
                  >
                    {processando === 'production' ? (
                      <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />Convertendo...</>
                    ) : (
                      <><CheckCircle2 className="w-4 h-4 mr-2" />APROVAR E CONVERTER (5 créditos)</>
                    )}
                  </Button>
                  <Button onClick={() => setStep('vetorizar')} variant="outline" className="border-zinc-700 text-zinc-300 h-12 px-4">
                    ← Voltar
                  </Button>
                  <Button onClick={reiniciar} variant="ghost" className="border border-zinc-700 text-zinc-400 h-12 px-4">
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
                {!user && <div className="text-[10px] text-zinc-500 text-center">Faça login para aprovar</div>}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="bg-green-950/30 border border-green-800/50 rounded-lg p-3 text-center">
                  <CheckCircle2 className="w-8 h-8 mx-auto text-green-400 mb-2" />
                  <p className="text-sm text-green-200">Conversão concluída em alta resolução!</p>
                  <p className="text-[10px] text-zinc-400">{resultado.creditosUsados} créditos utilizados</p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Button onClick={baixarSVG} className="bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white">
                    <Download className="w-4 h-4 mr-1" /> SVG
                  </Button>
                  <Button onClick={baixarPDF} className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100">
                    <FileText className="w-4 h-4 mr-1" /> PDF
                  </Button>
                  <Button onClick={async () => {
                    if (resultado.svg) {
                      const { jsPDF } = await import('jspdf')
                      const { svg2pdf } = await import('svg2pdf.js')
                      const pdf = new jsPDF()
                      const svgEl = new DOMParser().parseFromString(resultado.svg, 'image/svg+xml').documentElement
                      await svg2pdf(svgEl, pdf, { x: 0, y: 0, width: 210, height: 297 })
                      pdf.save(`${nomeArquivo.replace(/\.[^.]+$/, '')}.ai`)
                    }
                  }} className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100">
                    <PenTool className="w-4 h-4 mr-1" /> AI
                  </Button>
                </div>
                <Button onClick={reiniciar} variant="outline" className="w-full border-zinc-700 text-zinc-300 h-12">
                  <Trash2 className="w-4 h-4 mr-2" /> REINICIAR - Nova imagem
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ============================================================
// EXTRATOR ESTILO STAMPLAB (identificação + seleção de peças)
// ============================================================
function ExtratorStampLabStyle({
  imagem,
  setImagem,
  user,
  setModalAberto,
}: {
  imagem: string | null
  setImagem: (i: string | null) => void
  user: any
  setModalAberto: (m: any) => void
}) {
  const [elementos, setElementos] = useState<any[]>([])
  const [identificando, setIdentificando] = useState(false)
  const [extraindo, setExtraindo] = useState(false)
  const [resultados, setResultados] = useState<any[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [step, setStep] = useState<'upload' | 'identificar' | 'selecionar' | 'resultado'>('upload')

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = e.target?.result as string
      setImagem(img)
      setElementos([])
      setResultados([])
      setStep('identificar')
      identificarElementos(img)
    }
    reader.readAsDataURL(file)
  }

  const identificarElementos = async (img: string) => {
    setIdentificando(true)
    setErro(null)
    try {
      const res = await fetch('/api/identificar-elementos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData: img }),
      })
      const data = await res.json()
      if (res.ok && data.elementos) {
        setElementos(data.elementos)
        setStep('selecionar')
      } else {
        setErro(data.error || 'Erro ao identificar')
      }
    } catch {
      setErro('Erro de conexão')
    } finally {
      setIdentificando(false)
    }
  }

  const toggleElemento = (id: number) => {
    setElementos((prev) =>
      prev.map((el) => (el.id === id ? { ...el, selecionado: !el.selecionado } : el))
    )
  }

  const extrair = async () => {
    if (!imagem || !user) {
      if (!user) setModalAberto('login')
      return
    }
    const selecionados = elementos.filter((e) => e.selecionado)
    if (selecionados.length === 0) {
      setErro('Selecione pelo menos 1 elemento')
      return
    }
    setExtraindo(true)
    setErro(null)
    try {
      const res = await fetch('/api/extrair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: imagem,
          options: {
            upscale: true, analyze: true, removeBackground: true, vectorize: true,
            upscaleScale: 2, fundoBranco: true, maxCores: 32,
          },
        }),
      })
      const data = await res.json()
      if (res.ok) {
        setResultados(data.elementos || [])
        setStep('resultado')
      } else {
        if (data.needsPayment) setModalAberto('login')
        setErro(data.detalhe || data.error || 'Erro ao extrair')
      }
    } catch {
      setErro('Erro de conexão')
    } finally {
      setExtraindo(false)
    }
  }

  const baixarElemento = (nome: string, svg: string) => {
    baixarBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${nome}.svg`)
  }

  const categorias = elementos.reduce((acc, el) => {
    const cat = el.categoria || 'OUTROS'
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(el)
    return acc
  }, {} as Record<string, any[]>)

  const selecionados = elementos.filter((e) => e.selecionado)

  return (
    <div className="p-4 space-y-4">
      {step === 'upload' && !imagem && (
        <div
          className="border-2 border-dashed border-zinc-700 rounded-lg p-8 text-center hover:border-orvya-cyan-500/50 transition-colors cursor-pointer"
          onClick={() => {
            const input = document.createElement('input')
            input.type = 'file'
            input.accept = 'image/*'
            input.onchange = (e) => {
              const file = (e.target as HTMLInputElement).files?.[0]
              if (file) handleFile(file)
            }
            input.click()
          }}
        >
          <Upload className="w-10 h-10 mx-auto mb-3 text-zinc-500" />
          <p className="text-zinc-300 mb-1 text-sm">Envie a foto do cliente</p>
          <p className="text-[10px] text-zinc-500">PNG, JPG ou WebP · Ctrl+V</p>
        </div>
      )}

      {identificando && (
        <div className="text-center py-8">
          <div className="w-10 h-10 mx-auto mb-3 border-4 border-zinc-700 border-t-orvya-cyan-500 rounded-full animate-spin" />
          <p className="text-sm text-zinc-300">Identificando elementos da foto...</p>
          <p className="text-[10px] text-zinc-500 mt-1">Isso é grátis · não consome créditos</p>
        </div>
      )}

      {step === 'selecionar' && !identificando && (
        <>
          {imagem && (
            <div className="relative bg-zinc-950 rounded-lg overflow-hidden">
              <img src={imagem} alt="Foto" className="w-full max-h-[300px] object-contain" />
              {elementos.map((el) => (
                <div
                  key={el.id}
                  className={`absolute ${el.selecionado ? 'opacity-100' : 'opacity-40'}`}
                  style={{ top: `${(el.id * 12 + 5) % 80}%`, left: `${(el.id * 18 + 10) % 65}%` }}
                >
                  <div className={`px-2 py-1 rounded text-[10px] font-bold border-2 ${
                    el.selecionado
                      ? 'bg-orvya-cyan-500 text-white border-orvya-cyan-300'
                      : 'bg-zinc-800 text-zinc-400 border-zinc-600'
                  }`}>
                    {el.id} {el.selecionado ? '✓' : ''}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-xs text-zinc-400 uppercase tracking-wider">Peças da foto</Label>
              <span className="text-[10px] text-orvya-cyan-400">{selecionados.length} peças escolhidas</span>
            </div>

            {Object.entries(categorias).map(([categoria, els]) => (
              <div key={categoria} className="mb-3">
                <div className="text-[10px] text-zinc-500 uppercase mb-1">{categoria}</div>
                <div className="space-y-1">
                  {els.map((el) => (
                    <label
                      key={el.id}
                      className={`flex items-center gap-2 p-2 rounded cursor-pointer transition-colors border ${
                        el.selecionado
                          ? 'bg-orvya-cyan-500/10 border-orvya-cyan-500/50'
                          : 'bg-zinc-800 border-zinc-700 hover:bg-zinc-700'
                      }`}
                    >
                      <input type="checkbox" checked={el.selecionado} onChange={() => toggleElemento(el.id)} className="accent-orvya-cyan-500" />
                      <div className="w-5 h-5 rounded bg-orvya-cyan-500 text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                        {el.id}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs text-zinc-200 truncate">{el.nome}</div>
                        {el.descricao && <div className="text-[10px] text-zinc-500 truncate">{el.descricao}</div>}
                      </div>
                      {el.selecionado && (
                        <Badge className="bg-green-500/20 text-green-300 border-green-500/30 text-[9px]">✓ Escolhida</Badge>
                      )}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <Button
            onClick={extrair}
            disabled={extraindo || selecionados.length === 0}
            className="w-full h-12 bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white font-bold text-sm"
          >
            {extraindo ? (
              <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />Extraindo...</>
            ) : (
              <><Scissors className="w-4 h-4 mr-2" />EXTRAIR {selecionados.length} {selecionados.length === 1 ? 'PEÇA' : 'PEÇAS'} (5 créditos)</>
            )}
          </Button>

          {!user && <div className="text-[10px] text-zinc-500 text-center">Faça login para extrair as peças</div>}
          {erro && <div className="text-red-400 text-xs bg-red-950/30 border border-red-800/50 rounded p-2">{erro}</div>}
        </>
      )}

      {step === 'resultado' && (
        <>
          <div className="text-center py-4">
            <CheckCircle2 className="w-12 h-12 mx-auto text-green-400 mb-2" />
            <h3 className="text-lg font-bold">{resultados.length} {resultados.length === 1 ? 'peça extraída' : 'peças extraídas'}</h3>
            <p className="text-xs text-zinc-400">Em alta resolução e fundo transparente</p>
          </div>

          <div className="space-y-2">
            {resultados.map((el, i) => (
              <div key={i} className="border border-zinc-700 rounded p-2 bg-zinc-800/50">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-5 h-5 rounded bg-orvya-cyan-500 text-white text-[10px] font-bold flex items-center justify-center">{i + 1}</div>
                  {el.cor && <div className="w-4 h-4 rounded border border-zinc-600" style={{ backgroundColor: el.cor }} />}
                  <span className="text-xs text-zinc-200 flex-1 truncate">{el.nome}</span>
                  <Button onClick={() => baixarElemento(el.nome, el.svg)} size="sm" className="h-6 px-2 bg-orvya-cyan-500 hover:bg-orvya-cyan-600 text-white text-[10px]">
                    <Download className="w-3 h-3 mr-1" />SVG
                  </Button>
                </div>
                <div className="w-full h-16 rounded bg-zinc-950 flex items-center justify-center overflow-hidden"
                  style={{ background: 'repeating-conic-gradient(#1a1a1a 0% 25%, #2a2a2a 0% 50%) 50% / 8px 8px' }}>
                  <div className="max-w-full max-h-full" dangerouslySetInnerHTML={{ __html: el.svg }} style={{ width: '100%', height: '100%' }} />
                </div>
              </div>
            ))}
          </div>

          <Button
            onClick={() => { setStep('upload'); setImagem(null); setElementos([]); setResultados([]) }}
            variant="outline"
            className="w-full border-zinc-700 text-zinc-300"
          >
            Outra peça
          </Button>
        </>
      )}
    </div>
  )
}
