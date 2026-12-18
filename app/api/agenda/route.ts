import { NextRequest, NextResponse } from 'next/server'
import { AGENDA, FUSO, diasOferecidos, hojeSP, horaFim, horarioValido, inicioFim, limitesDoDia, previsaoLigacao, rotuloDia } from '@/lib/agenda'
import { disponibilidade } from '@/lib/disponibilidade'
import { abrirSalaMeet, agendaDestino, configurarMeetAutomatico, criarEvento, eventoDoLead, idsDasAgendas } from '@/lib/googleCalendar'
import { getQualificacao } from '@/lib/qualificacao'
import { avisarDatacrazyAgendamento } from '@/lib/datacrazy'

export const dynamic = 'force-dynamic'

const SEM_CACHE = { 'Cache-Control': 'no-store' }
const TAMANHO_MAXIMO_BYTES = 20_000

// GET /api/agenda → horários livres de hoje (se ainda der, com 2h de antecedência) e do próximo dia útil
export async function GET() {
  try {
    const agora = new Date()
    const hoje = hojeSP(agora)
    const dias = await Promise.all(
      diasOferecidos(AGENDA.diasUteis, agora).map(async (data) => {
        const disp = await disponibilidade(data, agora)
        return { data, ...rotuloDia(data), hoje: data === hoje, horarios: disp.horarios, modo: disp.modo }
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
  if (Number(req.headers.get('content-length') || 0) > TAMANHO_MAXIMO_BYTES) {
    return NextResponse.json({ error: 'grande_demais' }, { status: 413 })
  }
  // Só aceita pedidos vindos do próprio site.
  const origem = req.headers.get('origin')
  if (origem) {
    try {
      if (new URL(origem).host !== req.headers.get('host')) {
        return NextResponse.json({ error: 'origem_invalida' }, { status: 403 })
      }
    } catch {
      return NextResponse.json({ error: 'origem_invalida' }, { status: 403 })
    }
  }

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
  if (typeof data !== 'string' || !diasOferecidos().includes(data) || typeof hora !== 'string' || !horarioValido(hora)) {
    return NextResponse.json({ error: 'horario_invalido' }, { status: 400 })
  }

  // O servidor confere a qualificação de novo: só lead "Sim" marca reunião pela agenda.
  // Semi-qualificado vai para o WhatsApp, para não ocupar os horários dos qualificados.
  const qualificacao = getQualificacao({ valorDivida, situacaoDivida, garantias, bancos })
  if (qualificacao !== 'Sim') {
    return NextResponse.json({ error: 'nao_qualificado' }, { status: 403 })
  }

  const rotulo = rotuloDia(data)
  // ligacao: quando o time vai ligar para confirmar (aparece na tela de confirmação).
  const resumo = { data, hora, horaFim: horaFim(hora), ...rotulo, ligacao: previsaoLigacao(data, hora) }

  try {
    const { inicio, fim } = inicioFim(data, hora)
    const disp = await disponibilidade(data)

    if (disp.modo === 'simulacao') {
      return NextResponse.json({ ok: true, modo: 'simulacao', ...resumo, meetLink: null })
    }

    // Se este lead já marcou (clique duplo, página recarregada, outro dia), devolve a reunião existente.
    const oferecidos = diasOferecidos()
    const periodo = {
      inicio: limitesDoDia(oferecidos[0]).inicio,
      fim: limitesDoDia(oferecidos[oferecidos.length - 1]).fim,
    }
    const destino = agendaDestino()
    const agendasDoLead = Array.from(new Set([...(destino ? [destino] : []), ...idsDasAgendas()]))
    for (const id of agendasDoLead) {
      const existente = await eventoDoLead(id, leadId, periodo.inicio, periodo.fim)
      if (existente) {
        return NextResponse.json({ ok: true, modo: 'google', ...resumo, meetLink: existente.hangoutLink || null, repetido: true })
      }
    }

    const livres = disp.agendasLivres[hora] || []
    if (!livres.length) {
      return NextResponse.json({ error: 'horario_ocupado' }, { status: 409 })
    }
    // Com agenda de destino (ex.: Comercial KT), a reunião é criada lá e aguarda a confirmação do time.
    // Sem ela, várias agendas livres: escolhe a com menos compromissos no dia.
    const agenda =
      destino || [...livres].sort((a, b) => (disp.cargaPorAgenda[a] ?? 0) - (disp.cargaPorAgenda[b] ?? 0))[0]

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
          '',
          'Esta reunião poderá ser gravada e transcrita para registro e qualidade do atendimento.',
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

    // Gravação e transcrição automáticas do Meet. Se falhar (ex.: falta a permissão do Meet no token),
    // a reunião continua marcada normalmente; o erro só aparece no log.
    const gravar = process.env.GOOGLE_MEET_GRAVAR !== 'false'
    const transcrever = process.env.GOOGLE_MEET_TRANSCREVER !== 'false'
    let gravacao: 'ligada' | 'desligada' | 'falhou' = 'desligada'
    let transcricao: 'ligada' | 'desligada' | 'falhou' = 'desligada'
    if (evento.hangoutLink && (gravar || transcrever)) {
      try {
        await configurarMeetAutomatico(evento.hangoutLink, { gravar, transcrever })
        if (gravar) gravacao = 'ligada'
        if (transcrever) transcricao = 'ligada'
      } catch (err) {
        if (gravar) gravacao = 'falhou'
        if (transcrever) transcricao = 'falhou'
        console.error(`[agenda] não consegui ligar gravação/transcrição do Meet (evento=${evento.id}):`, err)
      }
    }

    // Sala aberta: qualquer pessoa com o link entra sem precisar ser aceita (GOOGLE_MEET_ACESSO=restrito desliga).
    // Pedido separado: se o Google recusar, a gravação e a transcrição continuam valendo.
    let acesso: 'aberto' | 'padrao' | 'falhou' = 'padrao'
    if (evento.hangoutLink && process.env.GOOGLE_MEET_ACESSO !== 'restrito') {
      try {
        await abrirSalaMeet(evento.hangoutLink)
        acesso = 'aberto'
      } catch (err) {
        acesso = 'falhou'
        console.error(`[agenda] não consegui abrir a sala do Meet (evento=${evento.id}):`, err)
      }
    }

    // Avisa o Datacrazy (fluxo de reunião agendada): marca o lead e manda a mensagem de confirmação.
    // Se falhar, a reunião continua marcada normalmente.
    const crm = await avisarDatacrazyAgendamento({
      leadId,
      nome: nome.trim(),
      email: convidado || '',
      whatsapp,
      qualificado: qualificacao,
      data,
      hora,
      horaFim: resumo.horaFim,
      semana: resumo.semana,
      meetLink: evento.hangoutLink || null,
    })

    return NextResponse.json({ ok: true, modo: 'google', ...resumo, meetLink: evento.hangoutLink || null, gravacao, transcricao, acesso, crm })
  } catch (err) {
    console.error('[agenda] erro ao agendar:', err)
    return NextResponse.json({ error: 'falha_agendamento' }, { status: 502 })
  }
}
