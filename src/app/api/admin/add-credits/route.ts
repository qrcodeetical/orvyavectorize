import { NextRequest, NextResponse } from 'next/server'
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

// POST - adiciona créditos manualmente a um cliente
export async function POST(req: NextRequest) {
  const admin = await checkAdmin()
  if (!admin) {
    return NextResponse.json({ error: 'Acesso negado' }, { status: 403 })
  }

  const { userId, creditos } = await req.json()

  if (!userId || !creditos || creditos <= 0) {
    return NextResponse.json({ error: 'userId e creditos obrigatórios' }, { status: 400 })
  }

  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) {
    return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 })
  }

  await db.user.update({
    where: { id: userId },
    data: { credits: { increment: creditos } },
  })

  // Registra transação manual
  await db.transaction.create({
    data: {
      userId,
      tipo: 'manual',
      creditos,
      valorCentavos: 0,
      status: 'paga',
      pagoEm: new Date(),
      pagadorNome: `Admin: ${admin.email}`,
    },
  })

  return NextResponse.json({
    ok: true,
    message: `${creditos} créditos adicionados a ${user.email}`,
    novosCreditos: user.credits + creditos,
  })
}
