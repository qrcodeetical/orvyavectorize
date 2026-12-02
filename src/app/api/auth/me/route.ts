import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'

export const runtime = 'nodejs'

export async function GET() {
  try {
    const cookieStore = await cookies()
    const session = cookieStore.get('vetorizar_session')?.value

    if (!session) {
      return NextResponse.json({ user: null })
    }

    const userId = session.split(':')[0]
    if (!userId) {
      return NextResponse.json({ user: null })
    }

    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        credits: true,
        plano: true,
        planoAte: true,
        role: true,
      },
    })

    if (!user) {
      return NextResponse.json({ user: null })
    }

    return NextResponse.json({ user })
  } catch (e) {
    return NextResponse.json({ user: null })
  }
}
