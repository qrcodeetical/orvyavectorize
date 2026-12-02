import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { PLANOS } from '../plans/route'

export const runtime = 'nodejs'

// Webhook para receber confirmação de pagamento PIX
// Em produção: configure este endpoint no painel do seu provedor (Mercado Pago, Pagar.me, etc.)
// O provedor vai chamar este endpoint quando o cliente pagar o PIX

interface WebhookPayload {
  txId?: string
  endToEndId?: string
  valor?: number
  pagador?: {
    doc?: string
    nome?: string
    banco?: string
  }
  status?: string
  // Campos específicos de cada provedor
  [key: string]: any
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as WebhookPayload
    console.log('[PIX Webhook] Recebido:', JSON.stringify(body))

    // Tenta extrair txId de vários formatos comuns (provedores diferentes)
    const txId = body.txId || body.txid || body.id || body.data?.txid
    if (!txId) {
      return NextResponse.json({ error: 'txId não informado' }, { status: 400 })
    }

    // Busca a transação
    const transaction = await db.transaction.findFirst({
      where: { pixTxId: txId },
    })

    if (!transaction) {
      console.warn(`[PIX Webhook] Transação não encontrada: ${txId}`)
      return NextResponse.json({ error: 'Transação não encontrada' }, { status: 404 })
    }

    if (transaction.status === 'paga') {
      // Já processada — retorna OK sem refazer
      return NextResponse.json({ ok: true, message: 'Já processada' })
    }

    // Marca como paga
    await db.transaction.update({
      where: { id: transaction.id },
      data: {
        status: 'paga',
        pagoEm: new Date(),
        pagadorDoc: body.pagador?.doc || body.pagador?.cpf || null,
        pagadorNome: body.pagador?.nome || body.pagador?.name || null,
        pagadorBanco: body.pagador?.banco || null,
      },
    })

    // Crédita o usuário
    const user = await db.user.findUnique({
      where: { id: transaction.userId },
    })
    if (!user) {
      console.error(`[PIX Webhook] User não encontrado: ${transaction.userId}`)
      return NextResponse.json({ error: 'User não encontrado' }, { status: 404 })
    }

    if (transaction.tipo === 'creditos') {
      // Pacote avulso: adiciona créditos
      await db.user.update({
        where: { id: user.id },
        data: { credits: { increment: transaction.creditos } },
      })
      console.log(`[PIX Webhook] +${transaction.creditos} créditos para ${user.email}`)
    } else if (transaction.tipo === 'mensal' || transaction.tipo === 'anual') {
      // Plano: ativa assinatura por X dias
      const dias = transaction.tipo === 'mensal' ? 30 : 365
      const planoAte = new Date()
      planoAte.setDate(planoAte.getDate() + dias)
      await db.user.update({
        where: { id: user.id },
        data: {
          plano: transaction.tipo,
          planoAte,
          credits: 999999, // ilimitado
        },
      })
      console.log(`[PIX Webhook] Plano ${transaction.tipo} ativado para ${user.email} até ${planoAte}`)
    }

    // Envia notificação ao desenvolvedor
    await notificarDesenvolvedor(transaction, user.email)

    return NextResponse.json({ ok: true, message: 'Pagamento processado' })
  } catch (e) {
    console.error('[PIX Webhook] Erro:', e)
    return NextResponse.json(
      { error: 'Erro ao processar webhook' },
      { status: 500 }
    )
  }
}

// Notifica o desenvolvedor que um PIX foi recebido
async function notificarDesenvolvedor(transaction: any, userEmail: string) {
  try {
    // Busca configuração do dev
    const devConfig = await db.devConfig.findUnique({ where: { id: 'singleton' } })

    const mensagem = `
🔔 NOVO PAGAMENTO PIX RECEBIDO

Cliente: ${userEmail}
Plano: ${transaction.tipo}
Valor: R$ ${(transaction.valorCentavos / 100).toFixed(2).replace('.', ',')}
Créditos: ${transaction.creditos > 0 ? transaction.creditos : 'ilimitado'}
TxID: ${transaction.pixTxId}
Pago em: ${new Date().toLocaleString('pt-BR')}

${transaction.pagadorNome ? `Pagador: ${transaction.pagadorNome}` : ''}
${transaction.pagadorDoc ? `Doc: ${transaction.pagadorDoc}` : ''}
${transaction.pagadorBanco ? `Banco: ${transaction.pagadorBanco}` : ''}
`.trim()

    console.log('[NOTIFICAÇÃO DEV]', mensagem)

    // Marca como notificado
    await db.transaction.update({
      where: { id: transaction.id },
      data: { notificadoDev: true },
    })

    // Aqui você integraria com:
    // - Telegram (enviar para devConfig.telegramChatId)
    // - Email (enviar para devConfig.emailNotify)
    // - Webhook customizado (POST para devConfig.webhookUrl)
    // Por enquanto, apenas loga no servidor

    if (devConfig?.telegramChatId) {
      // TODO: integrar com Telegram Bot API
      console.log(`[TELEGRAM] Para: ${devConfig.telegramChatId}`)
    }
    if (devConfig?.emailNotify) {
      // TODO: enviar email
      console.log(`[EMAIL] Para: ${devConfig.emailNotify}`)
    }
  } catch (e) {
    console.error('Erro ao notificar dev:', e)
  }
}
