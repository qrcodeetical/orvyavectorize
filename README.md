# ORVYA VECTORIZER

Sistema profissional de vetorização com IA. Converta imagens geradas por IA em vetores editáveis, separe elementos por camadas, detecte fontes, melhore resolução — tudo em um só lugar.

## Requisitos

- Node.js 18+ (recomendado 20+)
- Bun (package manager) — [instalar](https://bun.sh)
- Windows 10/11, macOS ou Linux

## Instalação local

```bash
# 1. Clone ou extraia o projeto
cd orvya-vectorizer

# 2. Instale as dependências
bun install

# 3. Configure as variáveis de ambiente
cp .env.example .env.local
# Edite .env.local com suas chaves de API

# 4. Configure o banco de dados
bun run db:push

# 5. Inicie o servidor de desenvolvimento
bun run dev

# 6. Acesse http://localhost:3000
```

## Criar conta de administrador

```bash
# 1. Acesse o site e crie uma conta normal (email + senha)

# 2. Promova a admin via API:
curl -X POST http://localhost:3000/api/admin/make-admin \
  -H "Content-Type: application/json" \
  -d '{"email":"seu-email@exemplo.com","secretKey":"vetorizar-admin-2026"}'

# 3. Faça logout e login novamente
# 4. A sidebar vai mostrar "Admin" e "Config"
```

## Build de produção

```bash
# Gerar build otimizado
bun run build

# Iniciar servidor de produção
bun run start

# O servidor roda na porta 3000
```

## APIs necessárias

| API | Função | Preço | Como obter |
|---|---|---|---|
| Vectorizer.AI | Vetorização profissional | $0.05-0.20/img | https://vectorizer.ai/api |
| WhatFontIs | Detecção de fonte | Grátis (200/dia) | https://www.whatfontis.com |
| Replicate | Upscale 4x | $0.006/img | https://replicate.com |
| Bria | Remover/gerar fundo | $0.018-0.032/img | https://bria.ai/api |
| OpenAI | Análise de imagem | $0.01/img | https://platform.openai.com |

## Estrutura do projeto

```
orvya-vectorizer/
├── src/
│   ├── app/
│   │   ├── page.tsx              # Página principal (landing + dashboard)
│   │   ├── layout.tsx            # Layout com Inter + JetBrains Mono
│   │   ├── globals.css           # Estilos globais
│   │   ├── orvya-tokens.css      # Design tokens ORVYA (120+ tokens)
│   │   └── api/
│   │       ├── auth/             # Login, registro, logout, me
│   │       ├── vetorizar/        # Vetorização (Vectorizer.AI + VTracer)
│   │       ├── extrair/          # Pipeline completo (4 etapas)
│   │       ├── reconstruir/      # FLAT 2D VECTOR com preview
│   │       ├── editar-imagem/    # Melhorar, expandir, corrigir, etc
│   │       ├── upscale/          # Upscale 4x
│   │       ├── fonte/            # Detecção de fonte
│   │       ├── analise/          # Análise de cores
│   │       ├── pix/              # Pagamentos PIX (create, confirm, webhook, plans, status)
│   │       ├── admin/            # Área admin (clients, stats, add-credits, make-admin)
│   │       └── status-provedores/# Status das APIs
│   ├── lib/
│   │   ├── db.ts                 # Prisma client
│   │   └── external-apis/
│   │       ├── vectorizer-ai.ts  # Integração Vectorizer.AI
│   │       ├── vtracer.ts        # Fallback gratuito
│   │       ├── upscale.ts        # Real-ESRGAN (Replicate)
│   │       ├── background-removal.ts # Bria + remove.bg
│   │       ├── openai-vision.ts  # GPT-4o-mini
│   │       ├── font-detection-real.ts # WhatFontIs + Mixfont + OpenAI
│   │       └── pipeline.ts       # Orquestração completa
│   └── components/ui/            # Componentes shadcn/ui
├── prisma/
│   └── schema.prisma             # Schema do banco (User, Transaction, UsoCredito, DevConfig)
├── scripts/
│   ├── vetorizar-worker.js       # Worker de vetorização (potrace + sharp)
│   ├── analise-worker.js         # Worker de análise de cores
│   └── color-cluster.js          # Clusterização de cores por distância
├── .env.example                  # Template de variáveis de ambiente
├── .env.local                    # Suas chaves (NÃO versionar)
└── package.json
```

## Modelo de negócio

```
Cliente paga PIX (R$ 1-5/imagem)
        ↓
   Seu site (ponte)
        ↓
APIs externas ($0.12/imagem)
        ↓
LUCRO: ~R$ 0.25/imagem (margem 30%)
```

## Planos para clientes

| Plano | Preço | Créditos | Peças/mês |
|---|---|---|---|
| Basic | R$ 129/mês | 3.500 | ≈ 50 |
| Designer | R$ 199/mês | 7.700 | ≈ 110 |
| Pro | R$ 309/mês | 12.600 | ≈ 180 |
| Studio | R$ 549/mês | 28.000 | ≈ 400 |
| Fábrica | R$ 1.197/mês | 70.000 | ≈ 1000 |

## Design System

O projeto segue o ORVYA Brand & Digital Product System v1.0:
- **Cores primárias**: Navy #353375 + Ciano #00AFEF
- **Cores semânticas**: Success #10B981, Warning #F59E0B, Error #EF4444, Info #3B82F6
- **Tipografia**: Inter (primary) + JetBrains Mono (código)
- **Tokens**: 120+ variáveis CSS em `orvya-tokens.css`
