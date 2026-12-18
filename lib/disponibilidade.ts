import { AGENDA, inicioFim, limitesDoDia, respeitaAntecedencia } from '@/lib/agenda'
import {
  agendaDestino,
  googleConfigurado,
  idsDasAgendas,
  inicioDasReunioesDaLP,
  limitePorHorario,
  ocupados,
  type Intervalo,
} from '@/lib/googleCalendar'

export type Horario = { hora: string; livre: boolean }
export type DisponibilidadeDia = {
  horarios: Horario[]
  /** Para cada hora livre, as agendas que estão livres nela. */
  agendasLivres: Record<string, string[]>
  /** Quantos compromissos cada agenda já tem no dia (para escolher a menos cheia). */
  cargaPorAgenda: Record<string, number>
  modo: 'google' | 'simulacao'
}

function sobrepoe(a: Intervalo, inicio: Date, fim: Date): boolean {
  return a.start < fim && a.end > inicio
}

// Sem credenciais do Google: horários fictícios, sempre os mesmos para o mesmo dia.
function simulacao(data: string, agora: Date): DisponibilidadeDia {
  const seed = Number(data.slice(8, 10)) * 7 + Number(data.slice(5, 7)) * 13
  const horarios = AGENDA.horarios
    .map((hora, i) => ({ hora, livre: (i * 3 + seed) % 7 >= 2 }))
    .filter((h) => respeitaAntecedencia(data, h.hora, agora))
  const agendasLivres: Record<string, string[]> = {}
  horarios.forEach((h) => (agendasLivres[h.hora] = h.livre ? ['simulacao'] : []))
  return { horarios, agendasLivres, cargaPorAgenda: { simulacao: 0 }, modo: 'simulacao' }
}

export async function disponibilidade(data: string, agora = new Date()): Promise<DisponibilidadeDia> {
  if (!googleConfigurado()) {
    // Em produção nunca simula: sem Google configurado, a página mostra o botão do WhatsApp.
    if (process.env.VERCEL_ENV === 'production') throw new Error('Google Agenda não configurado em produção')
    return simulacao(data, agora)
  }

  const ids = idsDasAgendas()
  const dia = limitesDoDia(data)
  const destino = agendaDestino()
  const limite = limitePorHorario()
  const [ocupadosPorAgenda, reunioesDaLP] = await Promise.all([
    ocupados(ids, dia.inicio, dia.fim),
    // Overbooking: quantas reuniões da página já caíram em cada horário da agenda de destino.
    destino && limite > 0 ? inicioDasReunioesDaLP(destino, dia.inicio, dia.fim) : Promise.resolve([] as Date[]),
  ])

  const agendasLivres: Record<string, string[]> = {}
  // Horários que já passaram ou que começam em menos que a antecedência mínima nem aparecem
  // (ex.: terça às 11h, com 2 horas de antecedência, terça só mostra das 13h em diante).
  const horarios = AGENDA.horarios
    .filter((hora) => respeitaAntecedencia(data, hora, agora))
    .map((hora) => {
      const { inicio, fim } = inicioFim(data, hora)
      let livres = ids.filter((id) => !ocupadosPorAgenda[id].some((b) => sobrepoe(b, inicio, fim)))
      // Horário que já atingiu o limite de reuniões da página aguardando confirmação: some da página.
      if (limite > 0 && reunioesDaLP.filter((d) => d.getTime() === inicio.getTime()).length >= limite) livres = []
      agendasLivres[hora] = livres
      return { hora, livre: livres.length > 0 }
    })

  const cargaPorAgenda: Record<string, number> = {}
  ids.forEach((id) => (cargaPorAgenda[id] = ocupadosPorAgenda[id].length))

  return { horarios, agendasLivres, cargaPorAgenda, modo: 'google' }
}
