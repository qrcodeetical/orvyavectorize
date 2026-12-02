import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

export const runtime = 'nodejs'

// Endpoint para o cliente verificar status da sua transação
export async function GET(req: NextRequest) {
  try {
    const cookieStore = await cookies()
    const session = cookieStore.get('vetorizar_session')?.value
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    const userId = session.split(':')[0]
    const { searchParams } = new URL(req.url)
    const txId = searchParams.get('txId')

    if (!txId) {
      return NextResponse.json({ error: 'txId obrigatório' }, { status: 400 })
    }

    const transaction = await db.transaction.findFirst({
      where: { pixTxId: txId, userId },
    })

    if (!transaction) {
      return NextResponse.json({ error: 'Transação não encontrada' }, { status: 404 })
    }

    return NextResponse.json({
      txId: transaction.pixTxId,
      status: transaction.status,
      valorCentavos: transaction.valorCentavos,
      creditos: transaction.creditos,
      tipo: transaction.tipo,
      pagoEm: transaction.pagoEm,
    })
  } catch (e) {
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}
