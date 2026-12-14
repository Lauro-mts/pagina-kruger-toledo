// Regra de qualificação usada no formulário (navegador) e na API de agenda (servidor).
// O texto "Semi-qualificado" é comparado literalmente pela automação do CRM.

export type Qualificacao = 'Sim' | 'Semi-qualificado' | 'Não'

export type RespostasQualificacao = {
  valorDivida: string
  situacaoDivida: string
  garantias: string
  bancos: string[]
}

export const QUALIFIED_BANKS = ['Itaú', 'Bradesco', 'Santander', 'Banco do Brasil']

const IN_ARREARS = ['Sim', 'Não, mas não tenho mais condições de pagar as próximas parcelas']

const HIGH_VALUE = [
  'Entre R$ 101 mil a R$ 300 mil',
  'Entre R$ 301 mil a R$ 500 mil',
  'Entre R$ 501 mil a R$ 1 milhão',
  'Acima de R$ 1 milhão',
]

export function getQualificacao(data: RespostasQualificacao): Qualificacao {
  const bancos = Array.isArray(data.bancos) ? data.bancos : []
  const highValue = HIGH_VALUE.includes(data.valorDivida)
  const inArrears = IN_ARREARS.includes(data.situacaoDivida)
  const noOrPartialGuarantee = data.garantias === 'Não' || data.garantias === 'Parcialmente'
  const hasQualifiedBank = bancos.some((b) => QUALIFIED_BANKS.includes(b))

  if (highValue && inArrears && noOrPartialGuarantee && hasQualifiedBank) return 'Sim'

  // Limiar: 51–100 mil + em atraso + sem garantia + banco-alvo.
  const semiValue = data.valorDivida === 'Entre R$ 51 mil a R$ 100 mil'
  if (semiValue && inArrears && data.garantias === 'Não' && hasQualifiedBank) return 'Semi-qualificado'

  return 'Não'
}
