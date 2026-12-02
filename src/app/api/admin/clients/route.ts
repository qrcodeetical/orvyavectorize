import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

export const runtime = 'nodejs'

// Middleware: verifica se user é admin
async function checkAdmin() {
  const cookieStore = await cookies()
  const session = cookieStore.get('vetorizar_session')?.value
  if (!session) return null
  const userId = session.split(':')[0]
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user || user.role !== 'admin') return null
  return user
}

// GET - lista todos os clientes com estatísticas
export async function GET() {
  const admin = await checkAdmin()
  if (!admin) {
    return NextResponse.json({ error: 'Acesso negado' }, { status: 403 })
  }

  // Busca todos os usuários
  const users = await db.user.findMany({
    select: {
      id: true,
      email: true,
      name: true,
      credits: true,
      plano: true,
      planoAte: true,
      role: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
  })

  // Para cada user, busca uso de créditos e transações
  const clientsWithStats = await Promise.all(
    users.map(async (u) => {
      const usos = await db.usoCredito.findMany({
        where: { userId: u.id },
        select: { creditos: true, acao: true, createdAt: true },
      })
      const transactions = await db.transaction.findMany({
        where: { userId: u.id, status: 'paga' },
        select: { valorCentavos: true, tipo: true, creditos: true, pagoEm: true },
      })

      const totalUsado = usos.reduce((s, u) => s + u.creditos, 0)
      const totalGasto = transactions.reduce((s, t) => s + t.valorCentavos, 0)
      const totalCreditosComprados = transactions.reduce((s, t) => s + t.creditos, 0)

      return {
        ...u,
        totalUsado,
        totalGastoCentavos: totalGasto,
        totalGastoReais: totalGasto / 100,
        totalCreditosComprados,
        numTransacoes: transactions.length,
        numUsos: usos.length,
        ultimoUso: usos[0]?.createdAt || null,
      }
    })
  )

  return NextResponse.json({ clients: clientsWithStats })
}
