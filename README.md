# Catálogo NoviDestro

Aplicação web que acompanha diariamente os catálogos de **Prime Video, Netflix, Disney+, HBO Max, Apple TV, Globoplay, Paramount+, Looke e AMC+** no Brasil,
detecta **títulos que entraram e saíram**, mostra **lançamentos**, **prévias** e os **mais vistos por plataforma**,
e envia **e-mail** aos usuários cadastrados quando há novidades.

- **Front:** HTML5 + CSS + JavaScript (ES modules, sem framework), interface escura estilo streaming.
- **Back:** Node.js + Express (JavaScript), checagem de tipos via JSDoc + TypeScript (`tsc --noEmit`).
- **Dados:** API do [TMDB](https://www.themoviedb.org/) · **Banco:** MongoDB Atlas (free) · **E-mail:** Brevo (API HTTP).
- **Hospedagem:** Render (plano free) · **Agendamento:** GitHub Actions chama a busca diária.

## Rodando localmente

Requer Node.js 20.10+.

```powershell
npm install
copy .env.example .env
npm run dev
```

Abra http://localhost:3000. **Sem nenhuma chave no `.env` a aplicação já funciona em modo demonstração**: títulos
fictícios, banco em memória e e-mails apenas no log. No primeiro acesso, vá em **Entrar** e crie o administrador.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor com recarga automática |
| `npm run typecheck` | Checagem de tipos de todo o JS (back, front e testes) |
| `npm test` | Testes unitários e de API (`node:test`) |
| `npm run check` | Typecheck + testes (roda também no build do Render e no CI) |
| `npm run job:daily` | Executa a busca diária pela linha de comando |

## Estrutura

```
src/
  config/          env.js (variáveis de ambiente) · providers.js (plataformas acompanhadas)
  domain/          tipos de domínio (JSDoc)
  repositories/    contrato + implementação em memória e MongoDB
  services/
    tmdb/          cliente TMDB real e fonte fictícia (demo/testes)
    catalog-diff.js       comparação pura entre snapshots (entradas/saídas)
    sync-service.js       busca diária: varre, compara, grava e notifica
    catalog-service.js    consultas das telas (home, mais vistos, lançamentos)
    notification-service.js  regras por usuário + envio do resumo
    email/         Brevo/console + template HTML do e-mail
    auth-service.js       Google, e-mail/senha, sessão JWT
  routes/          auth, users, jobs, catalog
  middleware/      autenticação e tratamento de erros
  app.js           monta o Express a partir das dependências (injeção)
  container.js     escolhe implementações conforme o .env
public/
  index.html · css/main.css
  js/core/         dom, api, store, router, format
  js/components/   navbar, hero, row, card, modal, toast
  js/pages/        home, top (mais vistos), releases (lançamentos), settings, login
test/              testes (diff, sync, notificações, API ponta a ponta, front)
```

Para acompanhar **outra plataforma**, adicione um item em `src/config/providers.js`.
Para criar **novas regras de notificação**, o ponto central é `filterChangesForUser` em `notification-service.js`.

## Como funciona a detecção de novidades

1. Todo dia, para cada plataforma, a aplicação lista todo o catálogo de assinatura (filmes e séries) no TMDB.
2. Compara com o snapshot do dia anterior: o que apareceu → **entrou**; o que sumiu → **saiu**.
3. Séries anunciadas (data de estreia futura) das redes de cada plataforma → **prévias**.
4. A 1ª execução apenas grava a base (não gera e-mails).
5. Proteção: se o catálogo de hoje vier com menos da metade dos títulos de ontem, as saídas são ignoradas
   (evita e-mail falso de "saiu" quando a API falha).

"Mais vistos" usa o índice de popularidade do TMDB restrito ao catálogo de cada plataforma — os serviços
não divulgam audiência oficial por API.

## Configuração das contas (uma vez)

### 1. TMDB
1. Crie a conta em https://www.themoviedb.org/signup e solicite a API em *Configurações › API*.
2. Copie o **API Read Access Token** (o token longo, v4) → `TMDB_TOKEN`.

### 2. MongoDB Atlas
1. https://www.mongodb.com/cloud/atlas/register → crie um cluster **M0 (free)**.
2. *Database Access*: crie um usuário com senha. *Network Access*: libere `0.0.0.0/0` (o Render free não tem IP fixo).
3. *Connect › Drivers*: copie a string `mongodb+srv://...` → `MONGODB_URI`.

### 3. Brevo (e-mail)
1. https://www.brevo.com → crie a conta gratuita (300 e-mails/dia).
2. *Senders & IP › Senders*: adicione e verifique o e-mail remetente → `MAIL_FROM_EMAIL`.
3. *SMTP & API › API Keys*: gere uma chave → `BREVO_API_KEY`.

### 4. Login com Google
1. https://console.cloud.google.com → crie um projeto → *APIs e serviços › Tela de consentimento OAuth* (tipo Externo).
2. *Credenciais › Criar credenciais › ID do cliente OAuth* → tipo **Aplicativo da Web**.
3. Em **Origens JavaScript autorizadas** adicione `http://localhost:3000` e `https://SEU-SERVICO.onrender.com`.
4. Copie o *Client ID* → `GOOGLE_CLIENT_ID`. Coloque seu Gmail em `ADMIN_EMAILS` para virar admin no primeiro login.

## Deploy no Render

1. Suba este projeto para um repositório no GitHub.
2. No Render: **New + › Blueprint** → selecione o repositório (usa o `render.yaml`).
3. Preencha as variáveis marcadas como *sync: false* (`APP_URL`, `TMDB_TOKEN`, `MONGODB_URI`, `GOOGLE_CLIENT_ID`,
   `ADMIN_EMAILS`, `BREVO_API_KEY`, `MAIL_FROM_EMAIL`). `JWT_SECRET` e `JOB_TOKEN` são gerados automaticamente.
4. O build roda `npm run check`: **se a checagem de tipos ou os testes falharem, o deploy não acontece.**

### Busca diária (GitHub Actions)

O plano free do Render "dorme" sem acesso, então o workflow `.github/workflows/daily-job.yml` acorda o serviço
e dispara `POST /api/jobs/daily` todo dia às 06:00 (Brasília). No GitHub, em *Settings › Secrets and variables › Actions*, crie:

- `APP_URL` — ex.: `https://catalogo-novidestro.onrender.com`
- `JOB_TOKEN` — o mesmo valor gerado no Render (*Environment*)

Também dá para rodar manualmente em *Actions › Busca diária › Run workflow* ou pelo botão **Buscar agora** em Configurações.

## Próximos passos sugeridos

- Regras adicionais por usuário (gênero, nota mínima, palavras-chave, resumo semanal).
- Confirmar saídas após 2 dias consecutivos de ausência para reduzir falsos positivos.
- Página de histórico de mudanças com filtros e busca.
