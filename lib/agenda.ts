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
  // Início de cada reunião. Ex.: AGENDA_HORARIOS="09:00,10:00,11:00,14:00,15:00,16:00,17:00"
  horarios: lista(process.env.AGENDA_HORARIOS, '09:00,10:00,11:00,12:00,14:00,15:00,16:00,17:00,18:00,19:00,20:00'),
  duracaoMin: Number(process.env.AGENDA_DURACAO_MIN || 60),
  // Dias sem atendimento além de sábado e domingo. Ex.: AGENDA_FERIADOS="2026-12-25,2027-01-01"
  feriados: new Set(lista(process.env.AGENDA_FERIADOS, '')),
  // Quantos dias o lead pode escolher (padrão 2: hoje, se ainda der, e o próximo dia útil).
  diasUteis: Math.max(1, Number(process.env.AGENDA_DIAS_UTEIS || 2)),
  // Antecedência mínima, em minutos, entre agora e o início da reunião (padrão: 2 horas).
  antecedenciaMin: Math.max(0, Number(process.env.AGENDA_ANTECEDENCIA_MIN || 120)),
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

/** O horário ainda pode ser marcado? Precisa começar com a antecedência mínima (padrão: 2 horas). */
export function respeitaAntecedencia(data: string, hora: string, agora = new Date()): boolean {
  const { inicio } = inicioFim(data, hora)
  return inicio.getTime() >= agora.getTime() + AGENDA.antecedenciaMin * 60_000
}

/**
 * Dias que o lead pode escolher: hoje, se for dia útil e ainda tiver algum horário com a antecedência
 * mínima, e depois os próximos dias úteis até completar AGENDA.diasUteis.
 * Ex.: terça às 11h → terça (a partir das 13h) e quarta. Terça às 17h → quarta e quinta.
 */
export function diasOferecidos(qtd = AGENDA.diasUteis, agora = new Date()): string[] {
  const hoje = hojeSP(agora)
  const dias: string[] = []
  if (ehDiaUtil(hoje) && AGENDA.horarios.some((hora) => respeitaAntecedencia(hoje, hora, agora))) dias.push(hoje)
  let d = hoje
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

/** Horário em que o time liga para confirmar as reuniões. Ex.: AGENDA_EXPEDIENTE="09:45-18:00" */
const [EXP_INICIO, EXP_FIM] = (process.env.AGENDA_EXPEDIENTE || '09:45-18:00').split('-').map((s) => s.trim())

function rotuloHora(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

/**
 * Quando o time vai ligar para confirmar a reunião.
 * Dentro do expediente (dia útil, das 9h45 às 18h): nos próximos 5 minutos.
 * Fora dele: no começo do próximo expediente, ou antes da reunião se ela for mais cedo que isso.
 */
export function previsaoLigacao(data: string, hora: string, agora = new Date()): { agora: boolean; quando: string } {
  const hoje = hojeSP(agora)
  const abre = (d: string) => new Date(`${d}T${EXP_INICIO}:00${OFFSET}`)
  const fecha = (d: string) => new Date(`${d}T${EXP_FIM}:00${OFFSET}`)
  if (ehDiaUtil(hoje) && agora >= abre(hoje) && agora < fecha(hoje)) {
    return { agora: true, quando: 'nos próximos 5 minutos' }
  }
  let dia = hoje
  if (!(ehDiaUtil(hoje) && agora < abre(hoje))) {
    do { dia = somarDias(dia, 1) } while (!ehDiaUtil(dia))
  }
  const { inicio } = inicioFim(data, hora)
  if (inicio.getTime() <= abre(dia).getTime()) {
    return { agora: false, quando: 'antes do horário da sua reunião' }
  }
  const nomeDia =
    dia === hoje ? 'hoje' : dia === somarDias(hoje, 1) ? 'amanhã' : rotuloDia(dia).semana.toLowerCase()
  return { agora: false, quando: `${nomeDia}, a partir das ${rotuloHora(EXP_INICIO)}` }
}

export const FUSO = { TZ, OFFSET }
