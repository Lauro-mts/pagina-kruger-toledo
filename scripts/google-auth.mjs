// Gera o GOOGLE_REFRESH_TOKEN da agenda da Kruger (rodar uma vez, no seu computador).
//
// Uso:
//   node scripts/google-auth.mjs SEU_CLIENT_ID SEU_CLIENT_SECRET
//
// Abra o link que aparecer, entre com a conta Google DA KRUGER (dona da agenda)
// e autorize. O refresh token aparece aqui no terminal.

import http from 'node:http'

const [clientId, clientSecret] = process.argv.slice(2)
if (!clientId || !clientSecret) {
  console.error('Uso: node scripts/google-auth.mjs CLIENT_ID CLIENT_SECRET')
  process.exit(1)
}

const PORTA = 53682
const REDIRECT = `http://127.0.0.1:${PORTA}`
const ESCOPOS = [
  'https://www.googleapis.com/auth/calendar.events', // criar as reuniões
  'https://www.googleapis.com/auth/calendar.freebusy', // ver horários ocupados
  'https://www.googleapis.com/auth/meetings.space.settings', // ligar gravação/transcrição do Meet
]

const authUrl =
  'https://accounts.google.com/o/oauth2/v2/auth?' +
  new URLSearchParams({
    client_id: clientId,
    redirect_uri: REDIRECT,
    response_type: 'code',
    scope: ESCOPOS.join(' '),
    access_type: 'offline',
    prompt: 'consent',
  })

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, REDIRECT)
  const code = url.searchParams.get('code')
  if (!code) {
    res.end('Nenhum código recebido. Feche esta aba e tente de novo.')
    return
  }
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: REDIRECT,
      grant_type: 'authorization_code',
    }),
  })
  const json = await r.json()
  if (!json.refresh_token) {
    res.end('Não veio refresh token. Veja o terminal.')
    console.error('\nResposta do Google:', json)
  } else {
    res.end('Pronto! Pode fechar esta aba e voltar ao terminal.')
    console.log('\nGOOGLE_REFRESH_TOKEN=' + json.refresh_token + '\n')
    console.log('Guarde esse valor só nas variáveis de ambiente da Vercel. Não envie por e-mail ou chat.\n')
  }
  servidor.close()
})

servidor.listen(PORTA, '127.0.0.1', () => {
  console.log('\nAbra este link no navegador e entre com a conta Google da Kruger:\n')
  console.log(authUrl + '\n')
})
