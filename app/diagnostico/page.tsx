import Script from 'next/script'
import MultiStepForm from '@/components/MultiStepForm'

export default function Diagnostico() {
  return (
    <main className="min-h-screen relative" style={{ backgroundColor: '#20264F' }}>
      <Script id="fb-pixel" strategy="afterInteractive">{`
        !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
        n.callMethod.apply(n,arguments):n.queue.push(arguments)};
        if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
        n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;
        s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}
        (window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
        fbq('init','583862243163677');fbq('track','PageView');
      `}</Script>
      <Script
        src="https://www.googletagmanager.com/gtag/js?id=AW-11079538677"
        strategy="afterInteractive"
      />
      <Script id="google-ads" strategy="afterInteractive">{`
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', 'AW-11079538677');
      `}</Script>
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'linear-gradient(135deg, #1a2040 0%, #20264F 40%, #2a3060 100%)' }}
      />

      {/* HERO */}
      <section className="relative z-10 px-6 md:px-12 py-4 md:py-20">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-20 items-center">

          {/* LEFT */}
          <div>
            <div className="inline-flex items-center gap-2 mb-3 md:mb-6">
              <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-xs font-semibold tracking-widest uppercase" style={{ color: '#F5F0DC99' }}>
                Diagnóstico Gratuito
              </span>
            </div>

            <h1
              className="text-2xl md:text-3xl xl:text-4xl font-light leading-tight mb-3 md:mb-6"
              style={{ fontFamily: "'Cormorant Garamond', serif", color: '#F5F0DC' }}
            >
              Em <span className="font-semibold italic">10 segundos</span> faremos um diagnóstico se a sua dívida pode ser{' '}
              <span className="font-semibold">reduzida em até 90%</span>
            </h1>

            <div className="w-12 h-px mb-3 md:mb-6" style={{ backgroundColor: '#F5F0DC44' }} />

            <div className="mt-3 md:mt-10 pt-3 md:pt-6 border-t flex items-center gap-3" style={{ borderColor: '#F5F0DC18' }}>
              <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: '#F5F0DC15' }}>
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="#F5F0DC" strokeWidth="1.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                </svg>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: '#F5F0DC66' }}>
                Escritório especializado em direito bancário e renegociação de dívidas corporativas e pessoais.
              </p>
            </div>
          </div>

          {/* RIGHT */}
          <div className="lg:pl-4">
            <div
              id="formulario"
              className="rounded-2xl p-6 md:p-8"
              style={{ backgroundColor: '#ffffff', boxShadow: '0 25px 60px rgba(0,0,0,0.35)' }}
            >
              <MultiStepForm />
            </div>

            <p className="text-center text-xs mt-4" style={{ color: '#F5F0DC66' }}>
              As vagas para a análise são limitadas e podem encerrar a qualquer momento!
            </p>
            <ul className="flex justify-center gap-8 mt-3">
              {[
                'Análise urgente',
                'Sem compromisso',
                'Resultado em segundos',
              ].map((text) => (
                <li key={text} className="flex items-center gap-2">
                  <div className="w-1 h-1 rounded-full" style={{ backgroundColor: '#F5F0DC66' }} />
                  <span className="text-xs font-medium tracking-wide" style={{ color: '#F5F0DCB3' }}>
                    {text}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div className="relative z-10 h-1 w-full" style={{ background: 'linear-gradient(90deg, transparent, #F5F0DC33, transparent)' }} />

      {/* SEÇÃO 2 — O PROBLEMA */}
      <section className="relative z-10 px-6 md:px-12 py-14 md:py-24">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10 md:mb-14">
            <span className="text-xs font-semibold tracking-widest uppercase" style={{ color: '#E07B2A' }}>
              O que está acontecendo de verdade
            </span>
            <h2
              className="text-2xl md:text-3xl font-light leading-tight mt-3 mb-4"
              style={{ fontFamily: "'Cormorant Garamond', serif", color: '#F5F0DC' }}
            >
              Quando a dívida atrasa, <span className="font-semibold italic">o banco não fica parado</span>
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: '#F5F0DC99' }}>
              Assim que uma empresa entra em atraso, o banco ativa um processo — e ele não foi desenhado para te ajudar.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
            {[
              {
                n: '01',
                title: 'Cobrança ativada',
                text: 'O banco aciona o time de cobrança e o gerente vira intermediário de pressão.',
              },
              {
                n: '02',
                title: 'As propostas protegem o banco',
                text: 'As condições que chegam até você foram pensadas para reduzir o risco do banco — não a sua dívida.',
              },
              {
                n: '03',
                title: 'O saldo cresce escondido',
                text: 'Juros compostos, tarifas e encargos fazem o valor real ser bem maior do que o extrato mostra.',
              },
              {
                n: '04',
                title: 'Você negocia no escuro',
                text: 'Sem assessoria jurídica, você aceita o que é oferecido porque não sabe o que pode exigir.',
              },
            ].map((item) => (
              <div
                key={item.n}
                className="rounded-2xl p-5"
                style={{ backgroundColor: '#F5F0DC0A', border: '1px solid #F5F0DC1A' }}
              >
                <span
                  className="block text-2xl font-light mb-2"
                  style={{ fontFamily: "'Cormorant Garamond', serif", color: '#E07B2A' }}
                >
                  {item.n}
                </span>
                <h3 className="text-sm font-semibold mb-2" style={{ color: '#F5F0DC' }}>
                  {item.title}
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: '#F5F0DC99' }}>
                  {item.text}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
            {['Atraso', 'Cobrança', 'Execução judicial', 'Bloqueio e penhora'].map((stage, i, arr) => (
              <div key={stage} className="flex items-center gap-2">
                <span
                  className="text-xs font-medium tracking-wide uppercase px-4 py-2 rounded-full"
                  style={{
                    backgroundColor: i === arr.length - 1 ? '#E07B2A22' : '#F5F0DC0A',
                    border: `1px solid ${i === arr.length - 1 ? '#E07B2A66' : '#F5F0DC1A'}`,
                    color: i === arr.length - 1 ? '#E07B2A' : '#F5F0DCCC',
                  }}
                >
                  {stage}
                </span>
                {i < arr.length - 1 && <span style={{ color: '#F5F0DC44' }}>→</span>}
              </div>
            ))}
          </div>

          <p className="text-center text-sm italic leading-relaxed max-w-2xl mx-auto" style={{ color: '#F5F0DCB3' }}>
            O custo desse caminho não é só financeiro. É operacional, reputacional e emocional — e quanto mais tempo passa, mais caro fica resolver.
          </p>
        </div>
      </section>

      <div className="relative z-10 h-1 w-full" style={{ background: 'linear-gradient(90deg, transparent, #F5F0DC33, transparent)' }} />

      {/* SEÇÃO 3 — O MECANISMO */}
      <section className="relative z-10 px-6 md:px-12 py-14 md:py-24">
        <div className="max-w-4xl mx-auto text-center">
          <span className="text-xs font-semibold tracking-widest uppercase" style={{ color: '#E07B2A' }}>
            O mecanismo que muda tudo
          </span>
          <h2
            className="text-2xl md:text-3xl font-light leading-tight mt-3 mb-6"
            style={{ fontFamily: "'Cormorant Garamond', serif", color: '#F5F0DC' }}
          >
            O banco também tem um <span className="font-semibold italic">problema</span> quando você não paga
          </h2>

          <div className="space-y-4 text-left mb-10">
            <p className="text-sm leading-relaxed" style={{ color: '#F5F0DCCC' }}>
              Por lei, o banco é obrigado a provisionar sua dívida como perda potencial. Isso trava capital, piora o balanço e reduz o lucro dele.
            </p>
            <p className="text-sm leading-relaxed" style={{ color: '#F5F0DCCC' }}>
              Quando entra uma ação judicial, o custo sobe ainda mais: o banco precisa alocar capital de contingência, contratar advogados e sustentar um processo que pode durar anos.
            </p>
            <p className="text-sm leading-relaxed" style={{ color: '#F5F0DCCC' }}>
              Diante disso, o banco faz uma conta simples: quanto custa continuar litigando versus fechar um acordo com desconto real. Nosso trabalho é fazer a segunda opção custar menos que a primeira.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            {[
              { from: 'R$ 600 mil', to: 'R$ 88 mil' },
              { from: 'R$ 354 mil', to: 'R$ 50 mil' },
            ].map((item) => (
              <div
                key={item.from}
                className="rounded-2xl p-6"
                style={{ backgroundColor: '#F5F0DC0A', border: '1px solid #F5F0DC1A' }}
              >
                <p className="text-xs uppercase tracking-widest mb-3" style={{ color: '#F5F0DC66' }}>
                  Dívida original
                </p>
                <p
                  className="text-lg font-semibold mb-3"
                  style={{ color: '#F5F0DC', fontFamily: "'Cormorant Garamond', serif" }}
                >
                  {item.from} <span style={{ color: '#F5F0DC66' }}>→</span> <span style={{ color: '#E07B2A' }}>{item.to}</span>
                </p>
                <p className="text-xs uppercase tracking-widest" style={{ color: '#F5F0DC66' }}>
                  Valor do acordo
                </p>
              </div>
            ))}
          </div>

          <p className="text-xs mb-10" style={{ color: '#F5F0DC55' }}>
            Resultados individuais variam conforme o volume de dívida, garantias e estratégia do caso.
          </p>

          <a
            href="#formulario"
            className="inline-block py-4 px-8 rounded-lg text-sm font-semibold tracking-widest uppercase transition-all duration-200 hover:opacity-90 active:scale-[0.99]"
            style={{ backgroundColor: '#E07B2A', color: 'white' }}
          >
            Quero saber se minha dívida se encaixa nesse cenário
          </a>
        </div>
      </section>

      <div className="relative z-10 h-1 w-full" style={{ background: 'linear-gradient(90deg, transparent, #F5F0DC33, transparent)' }} />

      {/* FOOTER */}
      <footer className="relative z-10 px-6 md:px-12 py-8" style={{ borderTop: '1px solid #F5F0DC12' }}>
        <div className="max-w-6xl mx-auto flex flex-col items-center gap-4 text-center">
          <p className="text-xs leading-relaxed max-w-2xl" style={{ color: '#F5F0DC44' }}>
            <span className="font-semibold" style={{ color: '#F5F0DC66' }}>AVISO LEGAL:</span> Resultados individuais variam conforme o volume de operação, segmento e estratégia de negócio. Todos os negócios envolvem riscos e resultados dependem de múltiplos fatores.
          </p>
          <div className="flex flex-wrap justify-center items-center gap-x-6 gap-y-2">
            <span className="text-xs" style={{ color: '#F5F0DC33' }}>
              © 2026 KRUGER TOLEDO SOCIEDADE INDIVIDUAL DE ADVOCACIA · CNPJ 51.110.147/0001-75 · Todos os direitos reservados.
            </span>
            <div className="flex items-center gap-4">
              <a href="/termos-de-uso" className="text-xs underline underline-offset-2 transition-colors hover:opacity-80" style={{ color: '#F5F0DC55' }}>
                Termos de Uso
              </a>
              <span style={{ color: '#F5F0DC22' }}>·</span>
              <a href="/politica-de-privacidade" className="text-xs underline underline-offset-2 transition-colors hover:opacity-80" style={{ color: '#F5F0DC55' }}>
                Política de Privacidade
              </a>
            </div>
          </div>
        </div>
      </footer>
    </main>
  )
}
