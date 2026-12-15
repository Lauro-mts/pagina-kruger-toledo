// Configuração e datas da agenda de reuniões. Tudo no horário de Brasília (UTC-3, sem horário de verão).

const TZ = 'America/Sao_Paulo'
const OFFSET = '-03:00'

function lista(valor: string | undefined, padrao: string): string[] {
  return (valor || padrao)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

export const AGENDA = {
  // Início de cada reunião. Ex.: AGENDA_HORARIOS="09:00,10:00,11:00,12:00,14:00,15:00,16:00,17:00,18:00,19:00,20:00"
  horarios: lista(process.env.AGENDA_HORARIOS, '09:00,10:00,11:00,12:00,14:00,15:00,16:00,17:00,18:00,19:00,20:00'),
  duracaoMin: Number(process.env.AGENDA_DURACAO_MIN || 60),
  // Dias sem atendimento além de sábado e domingo. Ex.: AGENDA_FERIADOS="2026-12-25,2027-01-01"
  feriados: new Set(lista(process.env.AGENDA_FERIADOS, '')),
  // Quantos dias úteis à frente o lead pode escolher (padrão: os 2 próximos dias úteis).
  diasUteis: Math.max(1, Number(process.env.AGENDA_DIAS_UTEIS || 2)),
}

/** Data de hoje em Brasília, no formato AAAA-MM-DD. */
export function hojeSP(agora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora)
}

function somarDias(ymd: string, n: number): string {
  const [a, m, d] = ymd.split('-').map(Number)
  const dt = new Date(Date.UTC(a, m - 1, d + n, 12))
  return dt.toISOString().slice(0, 10)
}

function diaDaSemana(ymd: string): number {
  const [a, m, d] = ymd.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d, 12)).getUTCDay()
}

export function ehDiaUtil(ymd: string): boolean {
  const dia = diaDaSemana(ymd)
  return dia !== 0 && dia !== 6 && !AGENDA.feriados.has(ymd)
}

/** Próximos dias úteis a partir de amanhã. */
export function proximosDiasUteis(qtd = AGENDA.diasUteis, agora = new Date()): string[] {
  const dias: string[] = []
  let d = hojeSP(agora)
  while (dias.length < qtd) {
    d = somarDias(d, 1)
    if (ehDiaUtil(d)) dias.push(d)
  }
  return dias
}

export function horarioValido(hora: string): boolean {
  return AGENDA.horarios.includes(hora)
}

export function inicioFim(data: string, hora: string): { inicio: Date; fim: Date } {
  const inicio = new Date(`${data}T${hora}:00${OFFSET}`)
  const fim = new Date(inicio.getTime() + AGENDA.duracaoMin * 60_000)
  return { inicio, fim }
}

export function limitesDoDia(data: string): { inicio: Date; fim: Date } {
  return {
    inicio: new Date(`${data}T00:00:00${OFFSET}`),
    fim: new Date(`${somarDias(data, 1)}T00:00:00${OFFSET}`),
  }
}

export function rotuloDia(data: string): { semana: string; dataCurta: string } {
  const [a, m, d] = data.split('-').map(Number)
  const dt = new Date(Date.UTC(a, m - 1, d, 12))
  const semana = dt.toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'UTC' })
  return {
    semana: semana.charAt(0).toUpperCase() + semana.slice(1),
    dataCurta: `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`,
  }
}

export function horaFim(hora: string): string {
  const [h, m] = hora.split(':').map(Number)
  const total = h * 60 + m + AGENDA.duracaoMin
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export const FUSO = { TZ, OFFSET }
