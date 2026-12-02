import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

export const runtime = 'nodejs'

async function checkAdmin() {
  const cookieStore = await cookies()
  const session = cookieStore.get('vetorizar_session')?.value
  if (!session) return null
  const userId = session.split(':')[0]
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user || user.role !== 'admin') return null
  return user
}

// GET - estatísticas globais para o admin
export async function GET() {
  const admin = await checkAdmin()
  if (!admin) {
    return NextResponse.json({ error: 'Acesso negado' }, { status: 403 })
  }

  // Total de clientes
  const totalClients = await db.user.count({ where: { role: 'user' } })

  // Total de transações pagas
  const transactions = await db.transaction.findMany({
    where: { status: 'paga' },
    select: { valorCentavos: true, creditos: true, tipo: true },
  })
  const receitaTotal = transactions.reduce((s, t) => s + t.valorCentavos, 0)
  const creditosVendidos = transactions.reduce((s, t) => s + t.creditos, 0)

  // Total de usos (gastos com APIs)
  const usos = await db.usoCredito.findMany({
    select: { creditos: true, acao: true, createdAt: true },
  })
  const creditosUsados = usos.reduce((s, u) => s + u.creditos, 0)

  // Custo estimado das APIs (R$ 0.58 por imagem)
  const custoEstimadoAPIs = creditosUsados * 0.58
  const lucroEstimado = receitaTotal / 100 - custoEstimadoAPIs

  // Usos por tipo
  const usosPorTipo: Record<string, number> = {}
  usos.forEach((u) => {
    const tipo = u.acao.split(' ')[0]
    usosPorTipo[tipo] = (usosPorTipo[tipo] || 0) + 1
  })

  // Transações por tipo
  const transPorTipo: Record<string, { count: number; valor: number }> = {}
  transactions.forEach((t) => {
    if (!transPorTipo[t.tipo]) transPorTipo[t.tipo] = { count: 0, valor: 0 }
    transPorTipo[t.tipo].count++
    transPorTipo[t.tipo].valor += t.valorCentavos
  })

  // Clientes por plano
  const clientsPorPlano = {
    free: await db.user.count({ where: { plano: 'free', role: 'user' } }),
    mensal: await db.user.count({ where: { plano: 'mensal', role: 'user' } }),
    anual: await db.user.count({ where: { plano: 'anual', role: 'user' } }),
  }

  return NextResponse.json({
    resumo: {
      totalClients,
      receitaTotalReais: receitaTotal / 100,
      creditosVendidos,
      creditosUsados,
      custoEstimadoAPIs: Number(custoEstimadoAPIs.toFixed(2)),
      lucroEstimado: Number(lucroEstimado.toFixed(2)),
      margem: receitaTotal > 0 ? Number(((lucroEstimado / (receitaTotal / 100)) * 100).toFixed(1)) : 0,
    },
    usosPorTipo,
    transPorTipo: Object.entries(transPorTipo).map(([tipo, d]) => ({
      tipo,
      count: d.count,
      valorReais: d.valor / 100,
    })),
    clientsPorPlano,
  })
}
