import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

// POST - promove um usuário a admin (usado na primeira configuração)
export async function POST(req: NextRequest) {
  try {
    const { email, secretKey } = await req.json()

    // Chave secreta para promover admin (definir no .env)
    const expectedKey = process.env.ADMIN_SECRET_KEY || 'vetorizar-admin-2026'

    if (secretKey !== expectedKey) {
      return NextResponse.json({ error: 'Chave secreta inválida' }, { status: 403 })
    }

    const user = await db.user.findUnique({ where: { email } })
    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    await db.user.update({
      where: { id: user.id },
      data: { role: 'admin' },
    })

    return NextResponse.json({ ok: true, message: `${email} agora é admin` })
  } catch (e) {
    return NextResponse.json({ error: 'Erro' }, { status: 500 })
  }
}
