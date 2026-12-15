# Krüger Toledo Advocacia — Página de Captura

## Como rodar

1. Instale as dependências:
```bash
npm install
```

2. Rode em modo desenvolvimento:
```bash
npm run dev
```

3. Acesse: http://localhost:3000

## Lógica de qualificação

Lead qualificado quando atende TODOS:
- Dívida acima de R$ 100 mil
- Situação: em atraso (Sim)
- Garantias: Não ou Parcialmente
- Banco: Itaú, Bradesco, Santander ou Banco do Brasil

Qualificado → dispara fbq('track', 'Lead') + redireciona WhatsApp 5551981385297
Não qualificado → exibe mensagem de encerramento (sem evento Pixel)

## Agenda de reuniões (Google Agenda)

O lead aprovado escolhe um horário de hoje (se ainda der, com 2h de antecedência) ou do próximo dia útil (abas de dia) e a reunião é criada direto
na agenda da Kruger, com link do Google Meet, convite por e-mail para o lead e gravação e transcrição
automáticas do Meet (começam quando alguém do escritório entra na reunião).

- `GET /api/agenda`: horários do próximo dia útil (consulta os ocupados no Google)
- Ao marcar, avisa o Datacrazy em `DATACRAZY_AGENDAMENTO_WEBHOOK_URL` (id, phone, name, email, qualificado,
  reuniao_status, reuniao_data, reuniao_dia_semana, reuniao_hora, reuniao_hora_fim, reuniao_link, pagina=V1).
- `POST /api/agenda`: confere de novo se o horário está livre, confere a qualificação
  e cria o evento. Responde 409 se alguém pegou o horário antes.

Os horários começam a carregar quando o lead chega na etapa de contato, para a agenda
aparecer na hora. Se o Google falhar, o lead vê o botão do WhatsApp como antes.

Sem credenciais, roda em modo simulação (só fora de produção). Variáveis em `.env.example`.

### Configurar as credenciais (uma vez)

1. No Google Cloud Console, com a conta da Kruger: crie um projeto e ative a **Google Calendar API**.
2. Em "Tela de permissão OAuth": se a conta for Google Workspace, escolha **Interno**.
   Se for Gmail comum, escolha **Externo** e depois clique em **Publicar app**
   (em modo "Teste" o token expira em 7 dias).
3. Em "Credenciais": crie um **ID do cliente OAuth** do tipo **App para computador**.
4. Ative também a **Google Meet REST API**. Rode `node scripts/google-auth.mjs CLIENT_ID CLIENT_SECRET`, abra o link, entre com a
   conta da Kruger e autorize. Copie o `GOOGLE_REFRESH_TOKEN` que aparecer.
5. Na Vercel, em Settings → Environment Variables, cadastre `GOOGLE_CLIENT_ID`,
   `GOOGLE_CLIENT_SECRET` e `GOOGLE_REFRESH_TOKEN`, e faça um novo deploy.
