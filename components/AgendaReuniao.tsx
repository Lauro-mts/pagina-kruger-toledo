'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const NAVY = '#20264F'
const ORANGE = '#E07B2A'
const WHATSAPP_ESCRITORIO = '5551981902430'

type Horario = { hora: string; livre: boolean }
type Dia = { data: string; semana: string; dataCurta: string; hoje?: boolean; horarios: Horario[] }
type RespostaAgenda = { modo: 'google' | 'simulacao'; duracaoMin: number; dias: Dia[] }
type Confirmacao = { data: string; hora: string; horaFim: string; semana: string; dataCurta: string; meetLink: string | null }

export type DadosLead = {
  leadId: string
  nome: string
  email: string
  whatsapp: string
  valorDivida: string
  situacaoDivida: string
  garantias: string
  bancos: string[]
}

// Os horários começam a carregar enquanto o lead ainda preenche o contato,
// para a agenda aparecer na hora em que ele é aprovado.
let agendaPromise: Promise<RespostaAgenda> | null = null

function buscarAgenda(): Promise<RespostaAgenda> {
  return fetch('/api/agenda', { cache: 'no-store' }).then((r) => {
    if (!r.ok) throw new Error(`agenda ${r.status}`)
    return r.json()
  })
}

export function prefetchAgenda() {
  if (!agendaPromise) {
    agendaPromise = buscarAgenda().catch((e) => {
      agendaPromise = null
      throw e
    })
    agendaPromise.catch(() => {})
  }
}

function linkWhatsApp(texto: string) {
  return `https://wa.me/${WHATSAPP_ESCRITORIO}?text=${encodeURIComponent(texto)}`
}

// Botão verde do WhatsApp, usado quando o lead não pode (ou não consegue) usar a agenda.
export function BotaoWhatsApp({ texto }: { texto?: string }) {
  return (
    <a
      href={linkWhatsApp(texto || 'Olá, fui aprovado e gostaria de agendar minha análise de passivos!')}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-center w-full py-4 px-6 rounded-2xl font-bold text-white text-base"
      style={{ background: 'linear-gradient(135deg, #1EB854 0%, #25D366 60%, #2EE076 100%)' }}
    >
      Agendar Consultoria pelo WhatsApp
    </a>
  )
}

function linkGoogleAgenda(c: Confirmacao) {
  const compacto = (hora: string) => `${c.data.replace(/-/g, '')}T${hora.replace(':', '')}00`
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: 'Consultoria de Passivos — Krüger Toledo Advocacia',
    dates: `${compacto(c.hora)}/${compacto(c.horaFim)}`,
    ctz: 'America/Sao_Paulo',
    details: c.meetLink
      ? `Reunião online com um especialista em passivos bancários.\n\nLink: ${c.meetLink}`
      : 'Reunião online com um especialista em passivos bancários.',
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

type Props = { lead: DadosLead; onConfirmado?: () => void }

export default function AgendaReuniao({ lead, onConfirmado }: Props) {
  const [agenda, setAgenda] = useState<RespostaAgenda | null>(null)
  const [erroCarregar, setErroCarregar] = useState(false)
  const [hora, setHora] = useState<string | null>(null)
  const [confirmando, setConfirmando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null)
  const [diaSel, setDiaSel] = useState<string | null>(null)

  const carregar = (forcar = false) => {
    if (forcar) agendaPromise = null
    prefetchAgenda()
    agendaPromise!
      .then((a) => {
        setAgenda(a)
        setErroCarregar(false)
      })
      .catch(() => setErroCarregar(true))
  }

  useEffect(() => {
    carregar()
  }, [])

  const vagas = (d: Dia) => d.horarios.filter((h) => h.livre).length
  const dias = agenda?.dias ?? []
  // Dia escolhido pelo lead; antes de ele escolher, o primeiro dia que ainda tem vaga.
  const dia = dias.find((d) => d.data === diaSel) ?? dias.find((d) => vagas(d) > 0) ?? dias[0]
  const livres = dia ? vagas(dia) : 0
  const outroDiaComVaga = dias.some((d) => d.data !== dia?.data && vagas(d) > 0)

  const escolherDia = (data: string) => {
    setDiaSel(data)
    setHora(null)
    setAviso(null)
  }

  const confirmar = async () => {
    if (!hora || !dia || confirmando) return
    setConfirmando(true)
    setAviso(null)
    try {
      const res = await fetch('/api/agenda', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...lead, data: dia.data, hora }),
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok && json.ok) {
        setConfirmacao(json)
        onConfirmado?.()
        return
      }
      if (res.status === 409) {
        setAviso(`O horário das ${hora} acabou de ser preenchido. Escolha outro abaixo.`)
        setHora(null)
        carregar(true)
        return
      }
      setAviso('Não conseguimos confirmar agora. Tente de novo ou fale com a gente no WhatsApp.')
    } catch {
      setAviso('Não conseguimos confirmar agora. Tente de novo ou fale com a gente no WhatsApp.')
    } finally {
      setConfirmando(false)
    }
  }

  if (confirmacao) {
    return <TelaConfirmada c={confirmacao} nome={lead.nome} whatsapp={lead.whatsapp} />
  }

  // Se a agenda não carregar, o lead não fica travado: cai no WhatsApp como antes.
  if (erroCarregar || (agenda && !dia)) {
    return <BotaoWhatsApp />
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key="agenda"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="text-left"
      >
        <div className="rounded-xl border p-4" style={{ borderColor: '#e5e7eb' }}>
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs font-semibold tracking-widest uppercase" style={{ color: NAVY }}>
              Escolha seu horário
            </p>
            {dia && (
              <span className="text-[11px] font-semibold" style={{ color: '#C45F1A' }}>
                {livres === 1 ? '1 vaga' : `${livres} vagas`}
              </span>
            )}
          </div>

          {!dia ? (
            <div className="py-10 flex flex-col items-center gap-3">
              <div className="w-6 h-6 rounded-full border-2 border-gray-200 animate-spin" style={{ borderTopColor: NAVY }} />
              <p className="text-xs text-gray-400">Carregando horários disponíveis...</p>
            </div>
          ) : (
            <>
              {dias.length > 1 ? (
                <>
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    {dias.map((d) => {
                      const ativo = d.data === dia.data
                      const n = vagas(d)
                      return (
                        <button
                          key={d.data}
                          onClick={() => escolherDia(d.data)}
                          className="rounded-lg border px-3 py-2.5 text-left transition-all duration-150 active:scale-[0.98]"
                          style={{ borderColor: ativo ? NAVY : '#d9dbe6', backgroundColor: ativo ? NAVY : 'white' }}
                        >
                          <span className="block text-sm font-semibold" style={{ color: ativo ? '#F5F0DC' : NAVY }}>
                            {d.hoje ? 'Hoje' : d.semana}
                          </span>
                          <span className="block text-xs" style={{ color: ativo ? '#F5F0DCcc' : '#6b7280' }}>
                            {d.dataCurta} · {n === 0 ? 'lotado' : n === 1 ? '1 vaga' : `${n} vagas`}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-xs text-gray-500 mb-4">
                    Reunião online · {agenda!.duracaoMin === 60 ? '1 hora' : `${agenda!.duracaoMin} min`} · horário de Brasília
                  </p>
                </>
              ) : (
                <div className="flex items-center gap-3 mb-4">
                  <div
                    className="w-12 h-12 rounded-lg flex flex-col items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: NAVY }}
                  >
                    <span className="text-[10px] uppercase tracking-wider" style={{ color: '#F5F0DCaa' }}>
                      {dia.semana.slice(0, 3)}
                    </span>
                    <span className="text-lg font-semibold leading-none" style={{ color: '#F5F0DC' }}>
                      {dia.dataCurta.slice(0, 2)}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-semibold" style={{ color: NAVY }}>
                      {dia.hoje ? 'Hoje' : dia.semana}, {dia.dataCurta}
                    </p>
                    <p className="text-xs text-gray-500">
                      Reunião online · {agenda!.duracaoMin === 60 ? '1 hora' : `${agenda!.duracaoMin} min`} · horário de Brasília
                    </p>
                  </div>
                </div>
              )}

              {aviso && (
                <p className="text-xs rounded-lg px-3 py-2 mb-3" style={{ backgroundColor: '#FFF4EC', color: '#C45F1A' }}>
                  {aviso}
                </p>
              )}

              {livres === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">
                  {outroDiaComVaga
                    ? 'Este dia já está lotado. Escolha o outro dia acima.'
                    : 'A agenda já está cheia. Fale com a gente no WhatsApp que encaixamos você.'}
                </p>
              ) : (
                <>
                  <Periodo titulo="Manhã" horarios={dia.horarios.filter((h) => h.hora < '12:00')} hora={hora} setHora={setHora} />
                  <Periodo titulo="Tarde" horarios={dia.horarios.filter((h) => h.hora >= '12:00')} hora={hora} setHora={setHora} />
                </>
              )}
            </>
          )}
        </div>

        <button
          onClick={confirmar}
          disabled={!hora || confirmando}
          className="w-full mt-4 py-4 rounded-xl text-sm font-bold tracking-wide uppercase text-white transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.99]"
          style={{ background: `linear-gradient(135deg, #C45F1A 0%, ${ORANGE} 60%, #F0A050 100%)` }}
        >
          {confirmando ? 'Confirmando...' : hora ? `Confirmar reunião às ${hora}` : 'Selecione um horário acima'}
        </button>

        <p className="text-center text-xs text-gray-400 mt-3">
          Nenhum horário serve?{' '}
          <a
            href={linkWhatsApp('Olá, fui aprovado e gostaria de agendar minha análise de passivos em outro horário!')}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
            style={{ color: NAVY }}
          >
            Fale com a gente no WhatsApp
          </a>
        </p>
      </motion.div>
    </AnimatePresence>
  )
}

function Periodo({
  titulo,
  horarios,
  hora,
  setHora,
}: {
  titulo: string
  horarios: Horario[]
  hora: string | null
  setHora: (h: string) => void
}) {
  if (!horarios.length) return null
  return (
    <>
      <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider mb-2">{titulo}</p>
      <div className="grid grid-cols-3 gap-2 mb-3">
        {horarios.map((h) => {
          const ativo = hora === h.hora
          return (
            <button
              key={h.hora}
              onClick={() => setHora(h.hora)}
              disabled={!h.livre}
              className="py-2.5 rounded-lg border text-sm font-semibold transition-all duration-150 active:scale-[0.97] disabled:cursor-not-allowed"
              style={{
                borderColor: ativo ? NAVY : !h.livre ? '#f0f0f0' : '#d9dbe6',
                backgroundColor: ativo ? NAVY : !h.livre ? '#fafafa' : 'white',
                color: ativo ? 'white' : !h.livre ? '#c8c8c8' : NAVY,
                textDecoration: !h.livre ? 'line-through' : 'none',
              }}
            >
              {h.hora}
            </button>
          )
        })}
      </div>
    </>
  )
}

function TelaConfirmada({ c, nome, whatsapp }: { c: Confirmacao; nome: string; whatsapp: string }) {
  const primeiroNome = (nome || '').trim().split(' ')[0]
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
      className="text-center"
    >
      <div
        className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
        style={{ backgroundColor: '#25D36620', border: '1.5px solid #25D36655' }}
      >
        <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="#1EB854" strokeWidth="2.5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      </div>
      <h3
        className="text-2xl font-semibold mb-2 leading-tight"
        style={{ fontFamily: "'Cormorant Garamond', serif", color: NAVY }}
      >
        {primeiroNome ? `${primeiroNome}, seu horário está reservado!` : 'Seu horário está reservado!'}
      </h3>
      <p className="text-sm text-gray-500 leading-relaxed mb-5">
        Um especialista em passivos bancários vai analisar o seu caso com você.
      </p>

      {/* Passo obrigatório: a reunião só é confirmada depois da ligação do time pelo WhatsApp. */}
      <div
        className="rounded-xl p-4 mb-5 text-left"
        style={{ background: 'linear-gradient(135deg, #FFF4EC 0%, #FFE8D6 100%)', border: '1.5px solid #E07B2A' }}
      >
        <div className="flex items-center gap-2 mb-2">
          <span
            className="flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold text-white flex-shrink-0"
            style={{ backgroundColor: '#E07B2A' }}
          >
            !
          </span>
          <span className="text-sm font-bold uppercase tracking-wide" style={{ color: '#C45F1A' }}>
            Falta 1 passo para confirmar
          </span>
        </div>
        <p className="text-sm leading-relaxed" style={{ color: NAVY }}>
          Para confirmar o seu compromisso, <strong>nosso time vai te ligar pelo WhatsApp</strong> no número{' '}
          <strong>{whatsapp}</strong>.
        </p>
        <p className="text-sm leading-relaxed mt-2" style={{ color: NAVY }}>
          <strong>É imprescindível atender essa ligação.</strong> Sem ela, não conseguimos confirmar a sua reunião e o horário pode ser liberado para outra pessoa.
        </p>
      </div>

      <div className="rounded-xl p-4 mb-5 text-left" style={{ backgroundColor: '#F7F7FA', border: '1px solid #e5e7eb' }}>
        <Linha rotulo="Data" valor={`${c.semana}, ${c.dataCurta}`} />
        <Linha rotulo="Horário" valor={`${c.hora} às ${c.horaFim}`} />
        <Linha rotulo="Formato" valor={c.meetLink ? 'Google Meet' : 'Reunião online'} />
        <Linha rotulo="Lembrete" valor={`WhatsApp ${whatsapp}`} ultima />
      </div>

      {c.meetLink && (
        <a
          href={c.meetLink}
          target="_blank"
          rel="noopener noreferrer"
          className="block w-full py-3 rounded-xl text-sm font-semibold mb-3 border"
          style={{ borderColor: NAVY, color: NAVY }}
        >
          Link da reunião: {c.meetLink.replace('https://', '')}
        </a>
      )}

      <a
        href={linkGoogleAgenda(c)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 w-full py-3.5 rounded-xl text-sm font-semibold mb-3 transition-all hover:opacity-90"
        style={{ backgroundColor: NAVY, color: 'white' }}
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
        Adicionar à minha agenda
      </a>
      <p className="text-xs text-gray-400 leading-relaxed">
        Fique atento ao seu WhatsApp: a ligação pode vir de um número que você não tem salvo. Separe extratos ou contratos das dívidas, se tiver em mãos. A reunião poderá ser gravada e transcrita para registro e qualidade do atendimento.
      </p>
    </motion.div>
  )
}

function Linha({ rotulo, valor, ultima }: { rotulo: string; valor: string; ultima?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 py-2 text-sm ${ultima ? '' : 'border-b'}`} style={{ borderColor: '#e9e9ef' }}>
      <span className="text-gray-500">{rotulo}</span>
      <span className="font-semibold text-right" style={{ color: NAVY }}>{valor}</span>
    </div>
  )
}
