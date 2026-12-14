// Acesso ao Google Agenda pela API REST, sem bibliotecas extras.
// Autenticação: OAuth com refresh token da conta do escritório (veja scripts/google-auth.mjs).

const TOKEN_URL = process.env.GOOGLE_OAUTH_TOKEN_URL || 'https://oauth2.googleapis.com/token'
const API_BASE = process.env.GOOGLE_CALENDAR_API_BASE || 'https://www.googleapis.com/calendar/v3'

export type Intervalo = { start: Date; end: Date }

export function googleConfigurado(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN,
  )
}

/** Agendas que recebem reuniões. Várias separadas por vírgula = rodízio entre closers. */
export function idsDasAgendas(): string[] {
  return (process.env.GOOGLE_CALENDAR_IDS || 'primary')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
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

async function google<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const token = await accessToken()
  const res = await fetch(`${API_BASE}${caminho}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
    cache: 'no-store',
  })
  if (!res.ok) {
    throw new Error(`Google Agenda ${caminho.split('?')[0]} falhou (${res.status}): ${(await res.text()).slice(0, 300)}`)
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
