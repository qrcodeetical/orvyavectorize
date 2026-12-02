import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import bcrypt from 'bcryptjs'
import { cookies } from 'next/headers'
import { randomUUID } from 'crypto'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const { email, password, name } = await req.json()

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email e senha são obrigatórios' },
        { status: 400 }
      )
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Senha deve ter no mínimo 6 caracteres' },
        { status: 400 }
      )
    }

    // Verifica se email já existe
    const existing = await db.user.findUnique({ where: { email } })
    if (existing) {
      return NextResponse.json(
        { error: 'Email já cadastrado' },
        { status: 400 }
      )
    }

    // Cria usuário com 5 créditos grátis iniciais
    const passwordHash = await bcrypt.hash(password, 10)
    const user = await db.user.create({
      data: {
        email,
        name: name || null,
        passwordHash,
        credits: 5,
        plano: 'free',
      },
    })

    // Cria sessão simples (token = userId + random)
    const sessionToken = `${user.id}:${randomUUID()}`
    const cookieStore = await cookies()
    cookieStore.set('vetorizar_session', sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30, // 30 dias
      path: '/',
    })

    return NextResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
      credits: user.credits,
      plano: user.plano,
      role: user.role,
    })
  } catch (e) {
    console.error('Erro no registro:', e)
    return NextResponse.json(
      { error: 'Erro ao registrar usuário' },
      { status: 500 }
    )
  }
}
