'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const NAVY = '#20264F'
const ORANGE = '#E07B2A'
const WHATSAPP_ESCRITORIO = '5551981902430'

type Horario = { hora: string; livre: boolean }
type Dia = { data: string; semana: string; dataCurta: string; hoje?: boolean; horarios: Horario[] }
type RespostaAgenda = { modo: 'google' | 'simulacao'; duracaoMin: number; dias: Dia[] }
type Confirmacao = {
  data: string
  hora: string
  horaFim: string
  semana: string
  dataCurta: string
  meetLink: string | null
  ligacao?: { agora: boolean; quando: string }
}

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

const VERDE = '#16A34A'
const VERDE_ZAP = '#1EB854'

function IconeTelefone({ className = 'w-5 h-5', cor = 'currentColor' }: { className?: string; cor?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.1 9.9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  )
}

function IconeCheck({ className = 'w-4 h-4', cor = 'currentColor' }: { className?: string; cor?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 13l4 4L19 7" />
    </svg>
  )
}

// Contagem de 5 minutos até a ligação do time (só no horário comercial).
// Ao chegar a zero, não mostra "00:00": avisa que a ligação está a caminho.
const TIMER_SEG = 5 * 60

function TimerLigacao() {
  const [restante, setRestante] = useState(TIMER_SEG)
  useEffect(() => {
    const inicio = Date.now()
    const id = setInterval(() => {
      const r = Math.max(0, TIMER_SEG - Math.floor((Date.now() - inicio) / 1000))
      setRestante(r)
      if (r === 0) clearInterval(id)
    }, 1000)
    return () => clearInterval(id)
  }, [])
  const mm = String(Math.floor(restante / 60)).padStart(2, '0')
  const ss = String(restante % 60).padStart(2, '0')
  const pct = ((TIMER_SEG - restante) / TIMER_SEG) * 100

  if (restante === 0) {
    return (
      <div className="mt-3 px-3 py-3 rounded-xl flex items-center gap-3" style={{ backgroundColor: '#1EB854', color: 'white' }}>
        <motion.span animate={{ rotate: [0, -12, 12, -12, 0] }} transition={{ duration: 0.8, repeat: Infinity, repeatDelay: 0.8 }}>
          <IconeTelefone className="w-5 h-5" cor="white" />
        </motion.span>
        <div>
          <p className="text-sm font-semibold leading-tight">Estamos te ligando agora</p>
          <p className="text-xs opacity-90 leading-snug mt-0.5">Se perdeu a ligação, fique tranquilo: vamos tentar de novo.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mt-3 px-3 pt-3 pb-3 rounded-xl" style={{ backgroundColor: NAVY }}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-white/70">Nossa ligação em</span>
        <span className="text-2xl font-semibold tabular-nums text-white tracking-wide">
          {mm}:{ss}
        </span>
      </div>
      <div className="h-1.5 rounded-full mt-2 overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}>
        <div className="h-full rounded-full transition-all duration-1000 ease-linear" style={{ width: `${pct}%`, backgroundColor: VERDE_ZAP }} />
      </div>
    </div>
  )
}

// Tela depois do agendamento: o horário fica reservado e a confirmação acontece
// na ligação do time pelo WhatsApp. Passo a passo em 3 etapas, com a ligação em destaque.
function TelaConfirmada({ c, nome, whatsapp }: { c: Confirmacao; nome: string; whatsapp: string }) {
  const primeiroNome = (nome || '').trim().split(' ')[0]
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
      <div className="text-center mb-7">
        <span
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] px-3 py-1 rounded-full"
          style={{ backgroundColor: '#16A34A14', color: VERDE }}
        >
          <IconeCheck className="w-3 h-3" cor={VERDE} />
          Horário reservado
        </span>
        <h3
          className="text-[28px] font-semibold mt-4 mb-2 leading-tight"
          style={{ fontFamily: "'Cormorant Garamond', serif", color: NAVY }}
        >
          {primeiroNome ? `${primeiroNome}, falta só um passo` : 'Falta só um passo'}
        </h3>
        <p className="text-sm text-gray-500 leading-relaxed">
          Sua reunião é confirmada na nossa ligação pelo WhatsApp.
        </p>
      </div>

      <ol className="text-left mb-6">
        {/* Etapa 1: feita */}
        <li className="flex gap-4">
          <div className="flex flex-col items-center">
            <span className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: VERDE }}>
              <IconeCheck cor="white" />
            </span>
            <span className="w-px flex-1 my-1" style={{ backgroundColor: '#D6D8E1' }} />
          </div>
          <div className="pb-5 pt-1">
            <p className="text-sm font-semibold" style={{ color: NAVY }}>Horário reservado</p>
            <p className="text-sm text-gray-500 mt-0.5">
              {c.semana}, {c.dataCurta} · {c.hora} às {c.horaFim}
            </p>
          </div>
        </li>

        {/* Etapa 2: agora */}
        <li className="flex gap-4">
          <div className="flex flex-col items-center">
            <span
              className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: VERDE_ZAP, boxShadow: '0 0 0 5px #1EB85422' }}
            >
              <IconeTelefone className="w-4 h-4" cor="white" />
            </span>
            <span className="w-px flex-1 my-1" style={{ backgroundColor: '#D6D8E1' }} />
          </div>
          <div className="pb-5 flex-1">
            <div className="rounded-2xl p-4 bg-white" style={{ border: '1px solid #1EB85455', boxShadow: '0 6px 20px -10px rgba(30,184,84,0.45)' }}>
              <div className="flex items-center justify-between gap-2 mb-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] whitespace-nowrap" style={{ color: VERDE }}>Próximo passo</p>
              </div>
              <p className="text-base font-semibold leading-snug" style={{ color: NAVY }}>Atenda nossa ligação no WhatsApp</p>
              <p className="text-sm text-gray-600 leading-relaxed mt-1.5">
                {c.ligacao?.agora ? (
                  <>Nosso time vai te ligar <strong style={{ color: NAVY }}>nos próximos 5 minutos</strong> para confirmar a sua reunião. Deixe o celular por perto.</>
                ) : c.ligacao ? (
                  <>Nosso time vai te ligar <strong style={{ color: NAVY }}>{c.ligacao.quando}</strong> para confirmar a sua reunião.</>
                ) : (
                  <>Vamos ligar para confirmar a sua reunião.</>
                )}{' '}
                Sem essa ligação, ela não fica confirmada.
              </p>
              {c.ligacao?.agora && <TimerLigacao />}
              <div className="flex items-center gap-2 mt-3 px-3 py-2 rounded-xl" style={{ backgroundColor: '#F4FBF6' }}>
                <IconeTelefone className="w-4 h-4 flex-shrink-0" cor={VERDE} />
                <span className="text-sm font-semibold" style={{ color: NAVY }}>{whatsapp}</span>
              </div>
              <p className="text-xs text-gray-400 mt-2">Pode ser de um número que você não tem salvo.</p>
            </div>
          </div>
        </li>

        {/* Etapa 3: depois */}
        <li className="flex gap-4">
          <div className="flex flex-col items-center">
            <span className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-semibold" style={{ border: '1.5px solid #D6D8E1', color: '#9CA3AF' }}>
              3
            </span>
          </div>
          <div className="pt-1">
            <p className="text-sm font-semibold text-gray-400">Consultoria de Passivos</p>
            <p className="text-sm text-gray-400 mt-0.5">Reunião online com um especialista em passivos bancários</p>
          </div>
        </li>
      </ol>

      <a
        href={linkGoogleAgenda(c)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 w-full py-3.5 rounded-xl text-sm font-semibold mb-4 transition-all hover:opacity-90"
        style={{ backgroundColor: NAVY, color: 'white' }}
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
        Adicionar à minha agenda
      </a>
      {c.meetLink && (
        <p className="text-xs text-center text-gray-500 mb-2">
          Link da reunião:{' '}
          <a href={c.meetLink} target="_blank" rel="noopener noreferrer" className="font-semibold underline" style={{ color: NAVY }}>
            {c.meetLink.replace('https://', '')}
          </a>
        </p>
      )}
      <p className="text-xs text-center text-gray-400 leading-relaxed">
        Separe extratos ou contratos das dívidas, se tiver em mãos. A reunião poderá ser gravada e transcrita para registro e qualidade do atendimento.
      </p>
    </motion.div>
  )
}

