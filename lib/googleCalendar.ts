// Acesso ao Google Agenda pela API REST, sem bibliotecas extras.
// Autenticação: OAuth com refresh token da conta do escritório (veja scripts/google-auth.mjs).

const TOKEN_URL = process.env.GOOGLE_OAUTH_TOKEN_URL || 'https://oauth2.googleapis.com/token'
const API_BASE = process.env.GOOGLE_CALENDAR_API_BASE || 'https://www.googleapis.com/calendar/v3'
const MEET_API_BASE = process.env.GOOGLE_MEET_API_BASE || 'https://meet.googleapis.com/v2'

export type Intervalo = { start: Date; end: Date }

export function googleConfigurado(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN,
  )
}

/**
 * Agendas que definem os horários livres na página (ex.: "Confirmados Peterson").
 * Várias separadas por vírgula = rodízio entre closers.
 */
// Agenda "Confirmados Peterson" (reuniões já confirmadas pelo time).
const AGENDA_CONFIRMADOS_PETERSON = 'c_58737f3163e72aaf2e1495bc71a65f41057435ae186168252278aa9b8f8a0f78@group.calendar.google.com'

export function idsDasAgendas(): string[] {
  return (process.env.GOOGLE_CALENDAR_IDS || AGENDA_CONFIRMADOS_PETERSON)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * Agenda onde a reunião marcada pela página é criada (ex.: "primary" = Comercial KT).
 * Se estiver definida, a página lê os horários livres de GOOGLE_CALENDAR_IDS, mas cria as reuniões aqui:
 * várias pessoas podem marcar o mesmo horário (overbooking) até o time confirmar e passar a reunião
 * para a agenda do closer. Sem ela, a reunião é criada na própria agenda livre (comportamento antigo).
 */
export function agendaDestino(): string | null {
  // Padrão: "primary" = agenda Comercial KT (a conta que autorizou o acesso). "nenhuma" desliga o overbooking.
  const v = (process.env.GOOGLE_CALENDAR_DESTINO ?? 'primary').trim()
  return v && v !== 'nenhuma' ? v : null
}

/** Quantas reuniões da página podem cair no mesmo horário da agenda de destino (0 = sem limite). */
export function limitePorHorario(): number {
  return Math.max(0, Number(process.env.AGENDA_MAX_POR_HORARIO ?? 3))
}

let tokenCache: { token: string; expiraEm: number } | null = null

async function accessToken(): Promise<string> {
  if (tokenCache && tokenCache.expiraEm > Date.now() + 60_000) return tokenCache.token
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN || '',
      grant_type: 'refresh_token',
    }),
    cache: 'no-store',
  })
  if (!res.ok) {
    throw new Error(`Google OAuth falhou (${res.status}): ${(await res.text()).slice(0, 300)}`)
  }
  const json = (await res.json()) as { access_token: string; expires_in: number }
  tokenCache = { token: json.access_token, expiraEm: Date.now() + json.expires_in * 1000 }
  return json.access_token
}

async function google<T>(caminho: string, init: RequestInit = {}, base = API_BASE): Promise<T> {
  const token = await accessToken()
  const res = await fetch(`${base}${caminho}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
    cache: 'no-store',
  })
  if (!res.ok) {
    throw new Error(`Google ${caminho.split('?')[0]} falhou (${res.status}): ${(await res.text()).slice(0, 300)}`)
  }
  return (await res.json()) as T
}

/** Horários ocupados de cada agenda no intervalo. */
export async function ocupados(ids: string[], inicio: Date, fim: Date): Promise<Record<string, Intervalo[]>> {
  type Resposta = {
    calendars: Record<string, { busy?: { start: string; end: string }[]; errors?: { reason: string }[] }>
  }
  const json = await google<Resposta>('/freeBusy', {
    method: 'POST',
    body: JSON.stringify({
      timeMin: inicio.toISOString(),
      timeMax: fim.toISOString(),
      timeZone: 'America/Sao_Paulo',
      items: ids.map((id) => ({ id })),
    }),
  })
  const resultado: Record<string, Intervalo[]> = {}
  for (const id of ids) {
    const cal = json.calendars?.[id]
    // Se o Google não devolver a agenda (sem permissão, id errado), tratamos como totalmente ocupada
    // para nunca oferecer um horário que não conseguimos verificar.
    if (!cal || (cal.errors && cal.errors.length)) {
      console.error(`[agenda] sem acesso à agenda ${id}:`, cal?.errors)
      resultado[id] = [{ start: inicio, end: fim }]
      continue
    }
    resultado[id] = (cal.busy || []).map((b) => ({ start: new Date(b.start), end: new Date(b.end) }))
  }
  return resultado
}

export type EventoGoogle = {
  id: string
  htmlLink?: string
  hangoutLink?: string
  start?: { dateTime?: string }
}

/** Procura uma reunião já criada para este lead (evita agendar duas vezes). */
export async function eventoDoLead(
  calendarId: string,
  leadId: string,
  inicio: Date,
  fim: Date,
): Promise<EventoGoogle | null> {
  const params = new URLSearchParams({
    privateExtendedProperty: `leadId=${leadId}`,
    timeMin: inicio.toISOString(),
    timeMax: fim.toISOString(),
    singleEvents: 'true',
    maxResults: '1',
  })
  const json = await google<{ items?: EventoGoogle[] }>(
    `/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
  )
  return json.items?.[0] || null
}

/** Origens das reuniões criadas pelas páginas (LP1 e V2), que dividem a mesma agenda de destino. */
const ORIGENS_LP = new Set(['lp-bancario', 'lp-gestao-passivo-v2'])

/** Início das reuniões criadas pelas páginas na agenda, no intervalo (para o limite de overbooking). */
export async function inicioDasReunioesDaLP(calendarId: string, inicio: Date, fim: Date): Promise<Date[]> {
  type Item = EventoGoogle & { status?: string; extendedProperties?: { private?: Record<string, string> } }
  const params = new URLSearchParams({
    timeMin: inicio.toISOString(),
    timeMax: fim.toISOString(),
    singleEvents: 'true',
    maxResults: '250',
  })
  const json = await google<{ items?: Item[] }>(`/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`)
  return (json.items || [])
    .filter((e) => e.status !== 'cancelled' && ORIGENS_LP.has(e.extendedProperties?.private?.origem || '') && e.start?.dateTime)
    .map((e) => new Date(e.start!.dateTime!))
}

export async function criarEvento(
  calendarId: string,
  evento: Record<string, unknown>,
  opcoes: { comMeet: boolean; avisarConvidados: boolean },
): Promise<EventoGoogle> {
  const params = new URLSearchParams({
    conferenceDataVersion: opcoes.comMeet ? '1' : '0',
    sendUpdates: opcoes.avisarConvidados ? 'all' : 'none',
  })
  return google<EventoGoogle>(`/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`, {
    method: 'POST',
    body: JSON.stringify(evento),
  })
}

/**
 * Liga a gravação e/ou a transcrição automáticas na sala do Meet da reunião (API do Google Meet).
 * Começam quando alguém do escritório com permissão entra na reunião.
 * Precisa da permissão https://www.googleapis.com/auth/meetings.space.settings no refresh token
 * e da "Google Meet REST API" ativada no projeto do Google Cloud.
 */
/**
 * Deixa a sala do Meet aberta: qualquer pessoa com o link entra direto, sem pedir para participar.
 * Assim o lead não fica esperando alguém aceitar, mesmo depois de a reunião mudar de agenda.
 */
export async function abrirSalaMeet(meetLink: string): Promise<void> {
  const codigo = new URL(meetLink).pathname.replace(/^\//, '').split('/')[0]
  if (!/^[a-z]+-[a-z]+-[a-z]+$/i.test(codigo)) throw new Error(`link do Meet inesperado: ${meetLink}`)
  const sala = await google<{ name: string }>(`/spaces/${codigo}`, {}, MEET_API_BASE)
  await google(
    `/${sala.name}?updateMask=config.accessType`,
    { method: 'PATCH', body: JSON.stringify({ config: { accessType: 'OPEN' } }) },
    MEET_API_BASE,
  )
}

export async function configurarMeetAutomatico(
  meetLink: string,
  opcoes: { gravar: boolean; transcrever: boolean },
): Promise<void> {
  if (!opcoes.gravar && !opcoes.transcrever) return
  const codigo = new URL(meetLink).pathname.replace(/^\//, '').split('/')[0]
  if (!/^[a-z]+-[a-z]+-[a-z]+$/i.test(codigo)) throw new Error(`link do Meet inesperado: ${meetLink}`)
  // O código da reunião (abc-defg-hij) serve de apelido para achar a sala.
  const sala = await google<{ name: string }>(`/spaces/${codigo}`, {}, MEET_API_BASE)

  const campos: string[] = []
  const artifactConfig: Record<string, unknown> = {}
  if (opcoes.gravar) {
    campos.push('config.artifactConfig.recordingConfig.autoRecordingGeneration')
    artifactConfig.recordingConfig = { autoRecordingGeneration: 'ON' }
  }
  if (opcoes.transcrever) {
    campos.push('config.artifactConfig.transcriptionConfig.autoTranscriptionGeneration')
    artifactConfig.transcriptionConfig = { autoTranscriptionGeneration: 'ON' }
  }
  await google(
    `/${sala.name}?updateMask=${campos.join(',')}`,
    { method: 'PATCH', body: JSON.stringify({ config: { artifactConfig } }) },
    MEET_API_BASE,
  )
}
