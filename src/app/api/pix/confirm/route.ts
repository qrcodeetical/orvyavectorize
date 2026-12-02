import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

export const runtime = 'nodejs'

// Endpoint para confirmação MANUAL de pagamento (sandbox/teste)
// Em produção, use o webhook /api/pix/webhook chamado pelo provedor
// Este endpoint permite que o cliente clique em "Já paguei" para testar

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies()
    const session = cookieStore.get('vetorizar_session')?.value
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    const userId = session.split(':')[0]
    const { txId } = await req.json()

    if (!txId) {
      return NextResponse.json({ error: 'txId obrigatório' }, { status: 400 })
    }

    const transaction = await db.transaction.findFirst({
      where: { pixTxId: txId, userId },
    })

    if (!transaction) {
      return NextResponse.json({ error: 'Transação não encontrada' }, { status: 404 })
    }

    if (transaction.status === 'paga') {
      return NextResponse.json({ ok: true, message: 'Já estava paga' })
    }

    // Simula webhook de pagamento
    await db.transaction.update({
      where: { id: transaction.id },
      data: {
        status: 'paga',
        pagoEm: new Date(),
        pagadorNome: 'Confirmação Manual',
      },
    })

    // Crédita o usuário
    if (transaction.tipo === 'creditos') {
      await db.user.update({
        where: { id: userId },
        data: { credits: { increment: transaction.creditos } },
      })
    } else if (transaction.tipo === 'mensal' || transaction.tipo === 'anual') {
      const dias = transaction.tipo === 'mensal' ? 30 : 365
      const planoAte = new Date()
      planoAte.setDate(planoAte.getDate() + dias)
      await db.user.update({
        where: { id: userId },
        data: { plano: transaction.tipo, planoAte, credits: 999999 },
      })
    }

    // Log para o desenvolvedor
    console.log(`[PIX CONFIRMADO MANUALMENTE] TxID: ${txId} - User: ${userId}`)

    return NextResponse.json({
      ok: true,
      message: 'Pagamento confirmado',
      creditosAdicionados: transaction.creditos,
    })
  } catch (e) {
    console.error('Erro ao confirmar:', e)
    return NextResponse.json({ error: 'Erro ao confirmar' }, { status: 500 })
  }
}
