import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { cookies } from 'next/headers'
import { PLANOS } from '../plans/route'
import QRCode from 'qrcode'
import { randomUUID } from 'crypto'

export const runtime = 'nodejs'
export const maxDuration = 30

// Configuração padrão do desenvolvedor (substitua por env vars ou DB em produção)
const DEV_CONFIG = {
  pixKey: process.env.PIX_KEY || 'dev@vetorizar-ia.com.br',
  pixKeyTipo: 'email' as 'cpf' | 'email' | 'telefone' | 'aleatoria',
  nomeDev: process.env.PIX_NOME || 'DESENVOLVEDOR VETORIZAR IA',
  cidadeDev: process.env.PIX_CIDADE || 'SAO PAULO',
}

// Gera o código PIX "Copia e Cola" (BR Code) no padrão do Banco Central
// Referência: https://www.bcb.gov.br/estabilidadefinanceira/pix
function gerarBRCode({
  chavePix,
  nome,
  cidade,
  valor,
  txId,
}: {
  chavePix: string
  nome: string
  cidade: string
  valor: number // em reais
  txId: string
}): string {
  // CRC16-CCITT (polinômio 0x1021) - exigido pelo BC
  function crc16(payload: string): string {
    let crc = 0xffff
    for (let i = 0; i < payload.length; i++) {
      crc ^= payload.charCodeAt(i) << 8
      for (let j = 0; j < 8; j++) {
        if (crc & 0x8000) crc = (crc << 1) ^ 0x1021
        else crc <<= 1
        crc &= 0xffff
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0')
  }

  // Monta cada campo no formato ID + tamanho + valor
  const field = (id: string, value: string) =>
    id + value.length.toString().padStart(2, '0') + value

  // Merchant Account Information (campo 26) - específico PIX
  const gui = field('00', 'br.gov.bcb.pix')
  const key = field('01', chavePix)
  const merchantAccount = field('26', gui + key)

  // Additional Data Field (campo 62) - txId
  const txIdField = field('05', txId)
  const additionalData = field('62', txIdField)

  // Payload format indicator (00) + Merchant Account (26) + Merchant Category Code (52)
  // + Transaction Currency (53) + Transaction Amount (54) + Country Code (58)
  // + Merchant Name (59) + Merchant City (60) + Additional Data (62) + CRC (63)
  const valorStr = valor.toFixed(2)
  const nomeSanitized = nome.substring(0, 25).toUpperCase().replace(/[^A-Z0-9 ]/g, '')
  const cidadeSanitized = cidade.substring(0, 15).toUpperCase().replace(/[^A-Z0-9 ]/g, '')

  const payload =
    field('00', '01') + // Payload format indicator
    field('01', '12') + // Point of sale - estático
    merchantAccount +
    field('52', '0000') + // Merchant category code
    field('53', '986') + // Currency - BRL
    field('54', valorStr) + // Amount
    field('58', 'BR') + // Country
    field('59', nomeSanitized) + // Merchant name
    field('60', cidadeSanitized) + // Merchant city
    additionalData +
    '6304' // CRC placeholder

  const crc = crc16(payload)
  return payload + crc
}

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies()
    const session = cookieStore.get('vetorizar_session')?.value

    if (!session) {
      return NextResponse.json(
        { error: 'Faça login para comprar créditos' },
        { status: 401 }
      )
    }

    const userId = session.split(':')[0]
    const user = await db.user.findUnique({ where: { id: userId } })
    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const { planoId } = await req.json()
    const plano = PLANOS.find((p) => p.id === planoId)
    if (!plano) {
      return NextResponse.json({ error: 'Plano inválido' }, { status: 400 })
    }

    // Gera txId único (até 25 chars alfanuméricos para PIX)
    const txId = `VET${Date.now().toString(36).toUpperCase()}${randomUUID().substring(0, 8).toUpperCase()}`.substring(0, 25)

    // Cria transação no banco
    const transaction = await db.transaction.create({
      data: {
        userId: user.id,
        tipo: plano.tipo,
        creditos: plano.creditos,
        valorCentavos: plano.valorCentavos,
        status: 'pendente',
        pixTxId: txId,
      },
    })

    // Gera BR Code (Copia e Cola do PIX)
    const valorReais = plano.valorCentavos / 100
    const brCode = gerarBRCode({
      chavePix: DEV_CONFIG.pixKey,
      nome: DEV_CONFIG.nomeDev,
      cidade: DEV_CONFIG.cidadeDev,
      valor: valorReais,
      txId,
    })

    // Gera QR Code como data URL
    const qrCodeDataUrl = await QRCode.toDataURL(brCode, {
      width: 320,
      margin: 1,
      color: { dark: '#000000', light: '#ffffff' },
    })

    // Atualiza transação com os dados do PIX
    await db.transaction.update({
      where: { id: transaction.id },
      data: {
        pixCode: brCode,
        pixQrCode: qrCodeDataUrl,
      },
    })

    return NextResponse.json({
      transactionId: transaction.id,
      txId,
      brCode,
      qrCode: qrCodeDataUrl,
      valor: valorReais.toFixed(2).replace('.', ','),
      valorCentavos: plano.valorCentavos,
      plano: {
        id: plano.id,
        nome: plano.nome,
        descricao: plano.descricao,
        creditos: plano.creditos,
        tipo: plano.tipo,
      },
      // Instruções para o cliente
      instrucoes: [
        'Abra o app do seu banco',
        'Escolha pagar via PIX → QR Code',
        'Aponte a câmera para o QR Code abaixo',
        'Confirme o pagamento',
        'Seus créditos serão liberados automaticamente',
      ],
    })
  } catch (e) {
    console.error('Erro ao criar transação PIX:', e)
    return NextResponse.json(
      {
        error: 'Erro ao gerar PIX',
        detalhe: e instanceof Error ? e.message : String(e),
      },
      { status: 500 }
    )
  }
}
