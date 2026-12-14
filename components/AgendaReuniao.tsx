'use client'

import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

// SIMULAÇÃO: os horários abaixo são fictícios e nada é salvo.
// Para ir ao ar, `carregarHorarios` deve buscar a agenda real (ex.: CRM Lexa
// "horários livres") e `confirmar` deve criar o evento e avisar o time.

const NAVY = '#20264F'
const ORANGE = '#E07B2A'

const HORARIOS_DO_DIA = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00']
const DURACAO_MIN = 60

// Próximo dia útil (pula sábado e domingo), no fuso de Brasília.
function proximoDiaUtil(): Date {
  const agoraSP = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }))
  const d = new Date(agoraSP.getFullYear(), agoraSP.getMonth(), agoraSP.getDate() + 1)
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1)
  return d
}

// Marca alguns horários como ocupados, sempre os mesmos para o mesmo dia,
// para a simulação parecer uma agenda de verdade.
function horariosOcupados(dia: Date): Set<string> {
  const seed = dia.getDate() * 7 + dia.getMonth() * 13
  return new Set(HORARIOS_DO_DIA.filter((_, i) => (i * 3 + seed) % 7 < 2))
}

function formatarDia(dia: Date) {
  const semana = dia.toLocaleDateString('pt-BR', { weekday: 'long' })
  const data = dia.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  return { semana: semana.charAt(0).toUpperCase() + semana.slice(1), data }
}

function linkGoogleAgenda(dia: Date, hora: string) {
  const [h, m] = hora.split(':').map(Number)
  const pad = (n: number) => String(n).padStart(2, '0')
  const ymd = `${dia.getFullYear()}${pad(dia.getMonth() + 1)}${pad(dia.getDate())}`
  const fim = new Date(2000, 0, 1, h, m + DURACAO_MIN)
  const inicio = `${ymd}T${pad(h)}${pad(m)}00`
  const termino = `${ymd}T${pad(fim.getHours())}${pad(fim.getMinutes())}00`
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: 'Consultoria de Passivos — Krüger Toledo Advocacia',
    dates: `${inicio}/${termino}`,
    ctz: 'America/Sao_Paulo',
    details: 'Reunião online de 1 hora com um especialista em passivos bancários.',
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

type Props = {
  nome: string
  whatsapp: string
  onConfirmado?: () => void
}

export default function AgendaReuniao({ nome, whatsapp, onConfirmado }: Props) {
  const dia = useMemo(proximoDiaUtil, [])
  const ocupados = useMemo(() => horariosOcupados(dia), [dia])
  const [hora, setHora] = useState<string | null>(null)
  const [confirmando, setConfirmando] = useState(false)
  const [confirmado, setConfirmado] = useState(false)
  const { semana, data } = formatarDia(dia)
  const primeiroNome = (nome || '').trim().split(' ')[0]
  const livres = HORARIOS_DO_DIA.length - ocupados.size

  const confirmar = () => {
    if (!hora || confirmando) return
    setConfirmando(true)
    // SIMULAÇÃO: aqui entraria o POST para criar a reunião no CRM.
    setTimeout(() => {
      setConfirmando(false)
      setConfirmado(true)
      onConfirmado?.()
    }, 900)
  }

  return (
    <AnimatePresence mode="wait">
      {!confirmado ? (
        <motion.div
          key="agenda"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.35 }}
          className="text-left"
        >
          <div className="rounded-xl border p-4" style={{ borderColor: '#e5e7eb' }}>
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-semibold tracking-widest uppercase" style={{ color: NAVY }}>
                Escolha seu horário
              </p>
              <span className="text-[11px] font-semibold" style={{ color: '#C45F1A' }}>
                {livres} vagas
              </span>
            </div>
            <div className="flex items-center gap-3 mb-4">
              <div
                className="w-12 h-12 rounded-lg flex flex-col items-center justify-center flex-shrink-0"
                style={{ backgroundColor: NAVY }}
              >
                <span className="text-[10px] uppercase tracking-wider" style={{ color: '#F5F0DCaa' }}>
                  {semana.slice(0, 3)}
                </span>
                <span className="text-lg font-semibold leading-none" style={{ color: '#F5F0DC' }}>
                  {data.slice(0, 2)}
                </span>
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: NAVY }}>
                  {semana}, {data}
                </p>
                <p className="text-xs text-gray-500">Reunião online · 1 hora · horário de Brasília</p>
              </div>
            </div>

            <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider mb-2">Manhã</p>
            <div className="grid grid-cols-3 gap-2 mb-3">
              {HORARIOS_DO_DIA.filter((h) => h < '12:00').map((h) => (
                <Slot key={h} h={h} ocupado={ocupados.has(h)} ativo={hora === h} onClick={() => setHora(h)} />
              ))}
            </div>
            <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider mb-2">Tarde</p>
            <div className="grid grid-cols-3 gap-2">
              {HORARIOS_DO_DIA.filter((h) => h >= '12:00').map((h) => (
                <Slot key={h} h={h} ocupado={ocupados.has(h)} ativo={hora === h} onClick={() => setHora(h)} />
              ))}
            </div>
          </div>

          <button
            onClick={confirmar}
            disabled={!hora || confirmando}
            className="w-full mt-4 py-4 rounded-xl text-sm font-bold tracking-wide uppercase text-white transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.99]"
            style={{ background: `linear-gradient(135deg, #C45F1A 0%, ${ORANGE} 60%, #F0A050 100%)` }}
          >
            {confirmando
              ? 'Confirmando...'
              : hora
                ? `Confirmar reunião às ${hora}`
                : 'Selecione um horário acima'}
          </button>

          <p className="text-center text-xs text-gray-400 mt-3">
            Nenhum horário serve?{' '}
            <a
              href={`https://wa.me/5551981902430?text=${encodeURIComponent(
                'Olá, fui aprovado e gostaria de agendar minha análise de passivos em outro horário!'
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2"
              style={{ color: NAVY }}
            >
              Fale com a gente no WhatsApp
            </a>
          </p>
        </motion.div>
      ) : (
        <motion.div
          key="confirmado"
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
            {primeiroNome ? `${primeiroNome}, sua reunião está confirmada!` : 'Sua reunião está confirmada!'}
          </h3>
          <p className="text-sm text-gray-500 leading-relaxed mb-5">
            Um especialista em passivos bancários vai analisar o seu caso com você.
          </p>

          <div className="rounded-xl p-4 mb-5 text-left" style={{ backgroundColor: '#F7F7FA', border: '1px solid #e5e7eb' }}>
            <Linha rotulo="Data" valor={`${semana}, ${data}`} />
            <Linha rotulo="Horário" valor={`${hora} às ${String(Number(hora?.slice(0, 2)) + 1).padStart(2, '0')}:00`} />
            <Linha rotulo="Formato" valor="Reunião online" />
            <Linha rotulo="Lembrete" valor={`WhatsApp ${whatsapp}`} ultima />
          </div>

          <a
            href={hora ? linkGoogleAgenda(dia, hora) : '#'}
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
            Você vai receber o link da reunião no seu WhatsApp. Separe extratos ou contratos das dívidas, se tiver em mãos.
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function Slot({ h, ocupado, ativo, onClick }: { h: string; ocupado: boolean; ativo: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={ocupado}
      className="py-2.5 rounded-lg border text-sm font-semibold transition-all duration-150 active:scale-[0.97] disabled:cursor-not-allowed"
      style={{
        borderColor: ativo ? NAVY : ocupado ? '#f0f0f0' : '#d9dbe6',
        backgroundColor: ativo ? NAVY : ocupado ? '#fafafa' : 'white',
        color: ativo ? 'white' : ocupado ? '#c8c8c8' : NAVY,
        textDecoration: ocupado ? 'line-through' : 'none',
      }}
    >
      {h}
    </button>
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
