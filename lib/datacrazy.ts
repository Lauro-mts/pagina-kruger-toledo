// Avisa o Datacrazy quando um lead marca reunião pela agenda da LP.
// O endereço é o webhook do fluxo de reunião agendada (o mesmo da LP V2; o campo pagina diz de qual LP veio) (variável DATACRAZY_AGENDAMENTO_WEBHOOK_URL).
// Sem a variável, não envia nada.

// Mesmo formato do /api/leads: dígitos com DDI 55, para o CRM achar o lead pelo telefone.
function telefoneParaCrm(raw: string): string {
  const digitos = (raw || '').replace(/\D/g, '')
  if (!digitos) return ''
  if (digitos.startsWith('55') && (digitos.length === 12 || digitos.length === 13)) return digitos
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`
  return digitos
}

export type AvisoAgendamento = {
  leadId: string
  nome: string
  email: string
  whatsapp: string
  qualificado: string
  data: string // AAAA-MM-DD
  hora: string // HH:MM
  horaFim: string
  semana: string // ex.: Quarta-feira
  meetLink: string | null
}

export async function avisarDatacrazyAgendamento(a: AvisoAgendamento): Promise<'enviado' | 'desligado' | 'falhou'> {
  const url = process.env.DATACRAZY_AGENDAMENTO_WEBHOOK_URL
  if (!url) return 'desligado'
  const [ano, mes, dia] = a.data.split('-')
  const corpo = {
    id: a.leadId,
    pagina: 'V1',
    name: a.nome,
    email: a.email,
    phone: telefoneParaCrm(a.whatsapp),
    qualificado: a.qualificado,
    reuniao_status: 'agendada',
    reuniao_data: `${dia}/${mes}/${ano}`,
    reuniao_dia_semana: a.semana,
    reuniao_hora: a.hora,
    reuniao_hora_fim: a.horaFim,
    reuniao_link: a.meetLink || '',
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) {
      console.error(`[agenda] datacrazy-agendamento falhou — status ${res.status}: ${(await res.text()).slice(0, 300)}`)
      return 'falhou'
    }
    console.log(`[agenda] datacrazy-agendamento ok — status ${res.status}`)
    return 'enviado'
  } catch (err) {
    console.error('[agenda] datacrazy-agendamento erro:', err)
    return 'falhou'
  }
}
