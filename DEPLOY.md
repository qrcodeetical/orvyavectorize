# DEPLOY - Guia de Publicação ORVYA VECTORIZER

## Opções de Hospedagem

### GRATUITAS

#### 1. Vercel (RECOMENDADO - gratuito para começar)
- **Plano grátis**: 100GB bandwidth/mês, Serverless Functions
- **Vantagem**: Next.js nativo, deploy automático via Git
- **Como fazer**:
```bash
# 1. Instale Vercel CLI
npm i -g vercel

# 2. No diretório do projeto
cd orvya-vectorizer
vercel

# 3. Siga as instruções (confirme tudo com Enter)
# 4. Configure as variáveis de ambiente no painel:
#    Settings → Environment Variables
#    Adicione TODAS as variáveis do .env.local

# 5. Para deploy de produção:
vercel --prod
```
- **Site**: https://vercel.com
- **Limite grátis**: 100GB bandwidth, 100GB-h serverless
- **Quando pagar**: $20/mês (Pro) quando passar de 1TB bandwidth

#### 2. Railway (bom para banco + app)
- **Plano grátis**: $5 de crédito/mês (aprox 500h)
- **Vantagem**: Suporta SQLite persistente + Node.js
- **Como fazer**:
```bash
# 1. Instale Railway CLI
npm i -g @railway/cli

# 2. No diretório do projeto
railway login
railway init
railway up

# 3. Configure variáveis no painel web
```
- **Site**: https://railway.app
- **Quando pagar**: $5/mês (Developer) — pago por uso

#### 3. Render (alternativa gratuita)
- **Plano grátis**: 750h/mês, Static Sites ilimitados
- **Como fazer**:
  1. Conecte repositório GitHub
  2. Tipo: Web Service
  3. Build: `bun install && bun run build`
  4. Start: `bun run start`
  5. Adicione variáveis de ambiente
- **Site**: https://render.com
- **Quando pagar**: $7/mês (Starter)

### PAGAS (para produção séria)

#### 4. Vercel Pro ($20/mês) — RECOMENDADO PARA PRODUÇÃO
- 1TB bandwidth
- Serverless Functions sem limite de tempo
- Analytics incluído
- Deploy preview automático
- Senhas para ambientes de preview
- **Melhor para**: Next.js apps que precisam escalar

#### 5. DigitalOcean VPS ($6-12/mês) — CONTROLE TOTAL
- Droplet 1GB RAM: $6/mês
- Droplet 2GB RAM: $12/mês (recomendado)
- **Como fazer**:
```bash
# 1. Crie um Droplet Ubuntu 22.04
# 2. SSH no servidor
ssh root@seu-ip

# 3. Instale Node.js + Bun
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs
curl -fsSL https://bun.sh/install | bash

# 4. Clone o projeto
git clone https://github.com/seu-usuario/orvya-vectorizer.git
cd orvya-vectorizer
bun install
cp .env.example .env.local
# Edite .env.local com suas chaves
bun run db:push
bun run build

# 5. Use PM2 para manter rodando
npm i -g pm2
pm2 start "bun run start" --name orvya
pm2 startup
pm2 save

# 6. Configure Nginx (proxy reverso)
apt install -y nginx
# Configure /etc/nginx/sites-available/orvya
# Aponte para localhost:3000

# 7. SSL gratuito com Let's Encrypt
apt install -y certbot python3-certbot-nginx
certbot --nginx -d seudominio.com
```
- **Melhor para**: Controle total, custo previsível

#### 6. Hostinger VPS ($3-10/mês) — ECONÔMICO
- VPS 1: $3.99/mês (1GB RAM)
- VPS 2: $7.99/mês (2GB RAM) — recomendado
- **Como fazer**: Mesmo processo do DigitalOcean
- **Site**: https://hostinger.com.br
- **Vantagem**: Pagamento em Reais, suporte em PT-BR

## Domínio

### Gratuito
- **Freenom**: domínios .tk, .ml, .ga grátis (não recomendado para produção)
- **GitHub Pages**: não serve para este projeto (precisa de servidor)

### Pago (recomendado)
- **Registro.br**: .com.br R$ 40/ano
- **Namecheap**: .com $8-12/ano
- **Hostinger**: .com R$ 35/ano + hospedagem

## Passo a passo completo (Vercel — recomendado)

### 1. Preparar o código
```bash
# No seu computador:
cd orvya-vectorizer

# Garanta que tudo está commitado
git add -A
git commit -m "ORVYA VECTORIZER pronto para deploy"

# Suba para GitHub
git remote add origin https://github.com/seu-usuario/orvya-vectorizer.git
git push -u origin main
```

### 2. Deploy na Vercel
```bash
# Opção A: CLI (mais rápido)
npm i -g vercel
vercel
# Confirme tudo com Enter
# Seu site estará em https://orvya-vectorizer.vercel.app

# Opção B: Dashboard (mais visual)
# 1. Acesse https://vercel.com/new
# 2. Importe seu repositório do GitHub
# 3. Framework Preset: Next.js (auto-detectado)
# 4. Build Command: bun run build
# 5. Install Command: bun install
# 6. Clique em Deploy
```

### 3. Configurar variáveis de ambiente
```bash
# No painel da Vercel:
# Settings → Environment Variables

# Adicione TODAS estas variáveis:
VECTORIZER_AI_API_ID=<defina-no-painel>
VECTORIZER_AI_API_SECRET=<defina-no-painel>
WHATFONTIS_API_KEY=<defina-no-painel>
REPLICATE_API_TOKEN=<defina-no-painel>
BRIA_API_KEY=<defina-no-painel>
OPENAI_API_KEY=<defina-no-painel>
PIX_KEY=<defina-no-painel>
PIX_NOME=ORVYA VECTORIZER
PIX_CIDADE=SAO PAULO
ADMIN_EMAIL=admin@orvya.com
DATABASE_URL=file:./db/custom.db

# Clique em Save em cada uma
# Depois: Deployments → Redeploy
```

### 4. Configurar domínio próprio
```bash
# No painel da Vercel:
# Settings → Domains
# Adicione: orvya.com.br (ou seu domínio)

# Configure DNS no seu provedor de domínio:
# Tipo: A
# Nome: @
# Valor: 76.76.21.21 (IP da Vercel)

# Ou CNAME:
# Tipo: CNAME
# Nome: www
# Valor: cname.vercel-dns.com
```

### 5. Criar admin em produção
```bash
# 1. Acesse https://seu-dominio.com
# 2. Clique em "Criar conta"
# 3. Registre com seu email

# 4. Promova a admin via terminal:
curl -X POST https://seu-dominio.com/api/admin/make-admin \
  -H "Content-Type: application/json" \
  -d '{"email":"seu-email@gmail.com","secretKey":"<ADMIN_SECRET>"}'

# 5. Faça logout e login novamente
# 6. A sidebar vai mostrar "Admin" e "Config"
```

### 6. Testar pagamentos PIX
```bash
# O sistema gera PIX dinâmico com QR Code
# Para testar:
# 1. Faça login como cliente normal
# 2. Clique em "Assinar plano"
# 3. Escolha um plano
# 4. Escaneie o QR Code com seu banco
# 5. Pague (ou use o botão "Já paguei" para teste)
# 6. Os créditos são adicionados automaticamente
```

## Comparativo de hospedagem

| Provedor | Grátis | Pago | Next.js | Banco | PIX | Recomendação |
|---|---|---|---|---|---|---|
| **Vercel** | 100GB/mês | $20/mês | Nativo | SQLite* | ✅ | MELHOR |
| Railway | $5 crédito | $5/mês | ✅ | SQLite | ✅ | Bom |
| Render | 750h/mês | $7/mês | ✅ | SQLite | ✅ | Bom |
| DigitalOcean | ❌ | $6/mês | Manual | SQLite | ✅ | Controle total |
| Hostinger | ❌ | R$ 15/mês | Manual | SQLite | ✅ | Econômico BR |

*SQLite funciona na Vercel mas é efêmero (reseta a cada deploy). Para produção, use um banco externo:

### Banco de dados para produção
| Provedor | Tipo | Grátis | Pago | Recomendação |
|---|---|---|---|---|
| **Turso** | SQLite distribuído | 9GB grátis | $29/mês | MELHOR para SQLite |
| **Supabase** | PostgreSQL | 500MB grátis | $25/mês | Bom |
| **PlanetScale** | MySQL | ❌ | $39/mês | Caro |
| **Neon** | PostgreSQL | 0.5GB grátis | $19/mês | Bom |

Para usar Turso (recomendado):
```bash
# 1. Crie conta em https://turso.tech
# 2. Crie um banco
# 3. Obtenha a URL e o token
# 4. Atualize DATABASE_URL no .env.local:
DATABASE_URL="libsql://seu-banco.turso.io?authToken=seu-token"
# 5. Atualize prisma/schema.prisma:
#    provider = "libsql"
# 6. Rode: bun run db:push
```

## Custo total estimado

### Iniciante (até 100 clientes)
| Item | Custo/mês |
|---|---|
| Vercel grátis | R$ 0 |
| APIs (100 imagens) | ~R$ 60 |
| Domínio | R$ 3 |
| **Total** | **~R$ 63/mês** |
| Receita (100 × R$ 2) | R$ 200 |
| **Lucro** | **~R$ 137/mês** |

### Profissional (500 clientes)
| Item | Custo/mês |
|---|---|
| Vercel Pro | R$ 100 |
| APIs (500 imagens) | ~R$ 300 |
| Turso (banco) | R$ 0 (grátis) |
| Domínio | R$ 3 |
| **Total** | **~R$ 403/mês** |
| Receita (500 × R$ 2) | R$ 1.000 |
| **Lucro** | **~R$ 597/mês** |

### Enterprise (2000+ clientes)
| Item | Custo/mês |
|---|---|
| Vercel Pro | R$ 100 |
| APIs (2000 imagens) | ~R$ 1.200 |
| Turso Scaler | R$ 150 |
| **Total** | **~R$ 1.450/mês** |
| Receita (2000 × R$ 2) | R$ 4.000 |
| **Lucro** | **~R$ 2.550/mês** |
