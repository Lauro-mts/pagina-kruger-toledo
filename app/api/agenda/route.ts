import { NextRequest, NextResponse } from 'next/server'
import {
  AGENDA,
  FUSO,
  horaFim,
  horarioValido,
  inicioFim,
  limitesDoDia,
  proximosDiasUteis,
  rotuloDia,
} from '@/lib/agenda'
import { disponibilidade } from '@/lib/disponibilidade'
import { criarEvento, eventoDoLead, idsDasAgendas } from '@/lib/googleCalendar'
import { getQualificacao } from '@/lib/qualificacao'

export const dynamic = 'force-dynamic'

const SEM_CACHE = { 'Cache-Control': 'no-store' }

// GET /api/agenda → horários do(s) próximo(s) dia(s) útil(eis)
export async function GET() {
  try {
    const dias = await Promise.all(
      proximosDiasUteis().map(async (data) => {
        const disp = await disponibilidade(data)
        return { data, ...rotuloDia(data), horarios: disp.horarios, modo: disp.modo }
      }),
    )
    // Fora de produção, mostra só os NOMES das variáveis que faltam (nunca os valores).
    const faltando =
      process.env.VERCEL_ENV !== 'production' && dias[0]?.modo === 'simulacao'
        ? ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN'].filter((n) => !process.env[n])
        : undefined
    return NextResponse.json(
      { modo: dias[0]?.modo, duracaoMin: AGENDA.duracaoMin, dias, ...(faltando ? { ambiente: process.env.VERCEL_ENV || 'local', faltando } : {}) },
      { headers: SEM_CACHE },
    )
  } catch (err) {
    console.error('[agenda] erro ao consultar disponibilidade:', err)
    return NextResponse.json({ error: 'indisponivel' }, { status: 503, headers: SEM_CACHE })
  }
}

function soDigitos(v: unknown): string {
  return String(v || '').replace(/\D/g, '')
}

function emailValido(v: unknown): v is string {
  return typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
}

// POST /api/agenda → confere o horário de novo e cria a reunião
export async function POST(req: NextRequest) {
  let body: Record<string, any>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'json_invalido' }, { status: 400 })
  }

  const { leadId, data, hora, nome, email, whatsapp, valorDivida, situacaoDivida, garantias, bancos } = body
  const telefone = soDigitos(whatsapp)

  if (typeof leadId !== 'string' || !/^[a-z0-9]{6,40}$/i.test(leadId)) {
    return NextResponse.json({ error: 'lead_invalido' }, { status: 400 })
  }
  if (typeof nome !== 'string' || !nome.trim() || telefone.length < 10 || telefone.length > 13) {
    return NextResponse.json({ error: 'contato_invalido' }, { status: 400 })
  }
  if (typeof data !== 'string' || !proximosDiasUteis().includes(data) || typeof hora !== 'string' || !horarioValido(hora)) {
    return NextResponse.json({ error: 'horario_invalido' }, { status: 400 })
  }

  // O servidor confere a qualificação de novo: só lead aprovado marca reunião.
  const qualificacao = getQualificacao({ valorDivida, situacaoDivida, garantias, bancos })
  if (qualificacao === 'Não') {
    return NextResponse.json({ error: 'nao_qualificado' }, { status: 403 })
  }

  const rotulo = rotuloDia(data)
  const resumo = { data, hora, horaFim: horaFim(hora), ...rotulo }

  try {
    const { inicio, fim } = inicioFim(data, hora)
    const disp = await disponibilidade(data)

    if (disp.modo === 'simulacao') {
      return NextResponse.json({ ok: true, modo: 'simulacao', ...resumo, meetLink: null })
    }

    // Se este lead já marcou (clique duplo, página recarregada), devolve a reunião existente.
    const dia = limitesDoDia(data)
    for (const id of idsDasAgendas()) {
      const existente = await eventoDoLead(id, leadId, dia.inicio, dia.fim)
      if (existente) {
        return NextResponse.json({ ok: true, modo: 'google', ...resumo, meetLink: existente.hangoutLink || null, repetido: true })
      }
    }

    const livres = disp.agendasLivres[hora] || []
    if (!livres.length) {
      return NextResponse.json({ error: 'horario_ocupado' }, { status: 409 })
    }
    // Várias agendas: escolhe a com menos compromissos no dia.
    const agenda = [...livres].sort((a, b) => (disp.cargaPorAgenda[a] ?? 0) - (disp.cargaPorAgenda[b] ?? 0))[0]

    const comMeet = process.env.GOOGLE_MEET !== 'false'
    const convidado = emailValido(email) ? email.trim() : null
    const listaBancos = Array.isArray(bancos) ? bancos.join(', ') : ''

    const evento = await criarEvento(
      agenda,
      {
        summary: `Consultoria de Passivos — ${nome.trim()}`,
        description: [
          'Agendado pela LP de bancário.',
          '',
          `Nome: ${nome.trim()}`,
          `WhatsApp: ${whatsapp}`,
          `E-mail: ${convidado || '(não informado)'}`,
          '',
          `Valor da dívida: ${valorDivida}`,
          `Em atraso: ${situacaoDivida}`,
          `Garantias: ${garantias}`,
          `Bancos: ${listaBancos}`,
          `Qualificação: ${qualificacao}`,
          '',
          `ID do lead: ${leadId}`,
        ].join('\n'),
        start: { dateTime: inicio.toISOString(), timeZone: FUSO.TZ },
        end: { dateTime: fim.toISOString(), timeZone: FUSO.TZ },
        attendees: convidado ? [{ email: convidado, displayName: nome.trim() }] : undefined,
        extendedProperties: { private: { leadId, origem: 'lp-bancario' } },
        conferenceData: comMeet
          ? { createRequest: { requestId: `lp-${leadId}`, conferenceSolutionKey: { type: 'hangoutsMeet' } } }
          : undefined,
        reminders: { useDefault: true },
      },
      { comMeet, avisarConvidados: Boolean(convidado) },
    )

    console.log(`[agenda] reunião criada ${data} ${hora} lead=${leadId} evento=${evento.id}`)
    return NextResponse.json({ ok: true, modo: 'google', ...resumo, meetLink: evento.hangoutLink || null })
  } catch (err) {
    console.error('[agenda] erro ao agendar:', err)
    return NextResponse.json({ error: 'falha_agendamento' }, { status: 502 })
  }
}
