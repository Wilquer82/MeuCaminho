# 📖 Meu Caminho de Luz — A Palavra Viva

> O Duolingo da Bíblia — App gamificado de leitura bíblica com monetização, devocionais, dicas de hebraico/grego e comunidade.

**Stack:** MERN (MongoDB, Express, React, Node.js) · PWA (Vite) · Capacitor (Android)

---

## 📌 Estado real do projeto (outubro/2026)

| Aspecto | Situação |
|---|---|
| **Fase** | **MVP / beta em desenvolvimento** — código e telas existem; não tratar o README inteiro como “já em produção para usuários finais” |
| **Backend** | API Express + MongoDB com rotas de auth, lições, progresso, devocional, missões, quiz, teologia, comunidade, curiosidades, assinatura (Stripe), feedback, bíblia |
| **Frontend** | React + Vite + Tailwind/PWA; telas de login/registro, home, categorias, bíblia, devocional, streak, missões, review/quiz, teologia, vídeos, curiosidades, comunidade, premium, perfil, sobre |
| **Monetização** | Rotas e UI de Premium/Stripe preparadas; depende de chaves reais e testes de webhook em ambiente de produção |
| **Deploy previsto** | API no Render (`meucaminhoback.onrender.com`); front PWA; empacote Android via Capacitor |
| **CI** | GitHub Actions: build do frontend no push/PR |

**O que já está modelado no código**
- Autenticação JWT, cadastro/login
- Fluxo de lições, progresso, streak e calendário
- Devocional, missões, quiz/revisão, teologia, curiosidades, comunidade
- Paywall / planos premium e integração Stripe (checkout + webhook)
- Feedback por e-mail (Nodemailer)
- Seed e scripts de verificação no backend

**O que ainda é visão / depende de operação**
- Conteúdo bíblico e curadoria completos em escala de produto
- Stripe e e-mail com credenciais de produção validadas
- Publicação na Play Store (AAB assinado)
- Métricas de retenção e ligas com base de usuários reais

> Ao ler as seções abaixo, use esta tabela como filtro: descrevem o **produto alvo** e o que a arquitetura suporta; o estado de prontidão para o usuário final é o desta seção.

---

## 📁 Estrutura do Projeto

```
MeuCaminho/
├── backend/                 # API Node.js + Express + MongoDB
│   ├── config/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── utils/
│   ├── tests/
│   ├── server.js
│   ├── seed.js
│   ├── package.json
│   └── .env.example
│
├── frontend/                # React + Vite + PWA
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
│
├── android/                 # Capacitor
├── docker-compose.yml
└── README.md
```

---

## ⚙️ Funcionalidades (visão do produto)

### 🎮 Gamificação
- **XP e níveis** — Sistema de pontos de experiência
- **Streak (ofensiva)** — Sequência diária de leitura
- **Calendário visual** — Dias completos, perdidos, congelados
- **Congeladores de ofensiva** — FREE: 2 · PREMIUM: ilimitados
- **Missões** — Mensais, semestrais, anuais e em dupla
- **Parabenizar amigos** — +5 XP para quem parabeniza
- **Ranking semanal** — Ligas (Bronze, Prata, Ouro)

### 📚 Planos de Leitura
- Anual, Semestral, Livre
- Categorias: Pentateuco, Juízes & Reinado, Poéticos, Profetas, Evangelhos, Cartas, Apocalipse
- **Curso extra:** Teologia Básica

### 📖 Revisão com Quiz
- Níveis básico / intermediário / avançado com XP diferente

### 💡 Curiosidades e vídeos
- Curiosidades bíblicas e integração com conteúdo educacional (ex.: BibleProject)

### 💎 Monetização (alvo)
| Plano | Preço | Benefícios (planejados) |
|---|---|---|
| **FREE** | R$ 0 | Limite diário de lições, congeladores limitados |
| **PREMIUM Mensal** | R$ 14,90/mês | Lições ilimitadas, recursos extras |
| **PREMIUM Anual** | R$ 124/ano | Desconto anual |
| **Vitalício** | R$ 299 | Pagamento único |

- Stripe (Checkout + Webhooks) no backend
- Paywall ao atingir limite diário

### 🙏 Devocional e feedback
- Devocional diário e compartilhamento social
- Pesquisa de satisfação + Nodemailer

---

## 🚀 Como rodar localmente

### Pré-requisitos
- Node.js ≥ 18
- MongoDB (local ou Atlas)
- Stripe e Gmail (opcional para monetização/e-mail)

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
# Edite .env com suas credenciais
npm run dev
```

> Produção (API): `https://meucaminhoback.onrender.com` (quando o serviço estiver no ar)

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

### 3. Variáveis de ambiente (backend)

```env
PORT=3000
MONGO_URI=mongodb://localhost:27017/verbovivo
JWT_SECRET=sua_chave_secreta_super_forte
FRONTEND_URL=http://localhost:5173

# Stripe (opcional no MVP local)
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_PRICE_MONTHLY=price_xxx
STRIPE_PRICE_ANNUAL=price_xxx
STRIPE_PRICE_LIFETIME=price_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx

# Email (opcional no MVP local)
EMAIL_USER=seu_app@gmail.com
EMAIL_PASSWORD=sua_senha_de_app_gmail
DEV_EMAIL=seu_email_pessoal@gmail.com
```

### 3.1. Produção no Render — variáveis que faltam configurar

> **Só documentação: nenhum valor real está neste README nem no `.env.example`.** Os valores vivem no painel do Render (serviço do back) e são configurados pelo Wilquer. Sem eles, partes do app ficam desligadas — ver a coluna "Sem ela".

| Variável | Para quê | Sem ela |
|---|---|---|
| `ADMIN_EMAIL` | E-mail do administrador (ex.: o e-mail do Wilquer). O usuário com esse e-mail vira `admin` no registro/login e é o único que pode usar `POST /api/achievements/seed` e `GET /api/feedback/stats` | Ninguém é admin; as rotas admin ficam fechadas para todo mundo |
| `EMAIL_USER` | Conta Gmail que envia os e-mails do app (remetente) | Reset de senha e alerta de login não funcionam |
| `EMAIL_PASSWORD` | Senha de app do Gmail (não a senha da conta; gerar em Conta Google → Segurança → Senhas de app) | Idem acima |
| `NODE_ENV` | Deve ser `production` no Render | Sem ele, os erros 500 devolvem detalhes internos e o HSTS/CSP do helmet não valem como em produção |
| `FRONTEND_URL` | `https://meucaminho.onrender.com` (URL do front) | O CORS só libera as origens listadas; o front pode ser rejeitado |
| `MONGO_URI` | URI de conexão do MongoDB (Atlas) | O back não sobe |
| `JWT_SECRET` | Segredo de assinatura dos tokens, longo e aleatório (≥32 caracteres) | O back não sobe; se fraco, tokens podem ser forjados |

**Como o SMTP funciona hoje (verificado no código):** o app usa `EMAIL_USER` / `EMAIL_PASSWORD` com o serviço Gmail do Nodemailer (`backend/utils/mailer.js`). **Não existem** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` nem `MAIL_FROM` no código — o remetente é o próprio `EMAIL_USER`. Sem `EMAIL_USER` + `EMAIL_PASSWORD`, `POST /auth/forgot-password` devolve **503** ("Redefinição por e-mail não configurada neste ambiente") e os alertas de login estranho só vão para o log, sem e-mail.

**⚠️ JWT_SECRET (item 25 da auditoria) — NÃO foi tocado nesta branch.** Só o Wilquer confirma se o `JWT_SECRET` de produção é longo/aleatório e nunca foi `'test-secret'`; se houver dúvida, ele rotaciona no Render e reinicia o back (todos os usuários precisarão logar de novo). O `server.js` trava na largada se `MONGO_URI` ou `JWT_SECRET` faltarem, e avisa se o `JWT_SECRET` tiver menos de 32 caracteres.

### 3.2. Popular lições em produção (sem apagar nada)

O catálogo de lições vive em `backend/data/lessons.js`. **Em produção não precisa de shell** (o plano grátis do Render não tem CLI/shell): a cada inicialização do backend — inclusive no deploy — o catálogo é sincronizado automaticamente com o banco (`backend/utils/lessonsSync.js`), inserindo/atualizando lições **sem apagar usuários nem progresso** e logando o resumo (`inseridas/atualizadas/inalteradas`). Se a sincronização falhar, o servidor sobe mesmo assim e o erro vai para o log. Para desligar, defina `LESSONS_AUTO_UPSERT=false` nas variáveis do serviço do back.

Quem tiver shell pode conferir/gravar na mão com o mesmo upsert:

```bash
cd backend
node scripts/upsert-lessons.js          # dry-run: só mostra o que faria
node scripts/upsert-lessons.js --apply  # grava (upsert por categoria+unidade+ordem)
```

O upsert é idempotente e preserva `completedBy`. **Nunca rode `node seed.js` em produção**: o seed apaga coleções, incluindo usuários. Desde o Ponto 3 ele tem trava no código (`backend/utils/seedGuard.js`): recusa com `NODE_ENV=production` e, fora de produção, só roda com as duas chaves `SEED_CONFIRM=APAGAR-TUDO node seed.js --force-destructive`.

### 3.3. Backup do MongoDB

Não assuma que existe backup automático: no MongoDB Atlas ele depende do plano do cluster (o plano gratuito M0 não tem backup contínuo). **Wilquer precisa confirmar no Atlas o plano do cluster e se o backup automático está ativo**; se não estiver, o backup manual abaixo é a rede de segurança antes de qualquer mudança arriscada.

Backup manual (requer [MongoDB Database Tools](https://www.mongodb.com/try/download/database-tools) instalado e `MONGO_URI` no ambiente — nunca commitar a URI):

```bash
cd backend
node scripts/backup-mongo.js --dry-run  # mostra o comando com a URI mascarada
node scripts/backup-mongo.js            # gera backend/backups/<timestamp>/
```

Guarde uma cópia fora do servidor. Restauração — teste antes num banco descartável, nunca direto em produção:

```bash
mongorestore --uri "$MONGO_URI" --drop backend/backups/<timestamp>/<banco>
```

O `--drop` apaga as coleções de destino antes de restaurar: só com certeza absoluta do destino e com um backup fresco em mãos. Backup que nunca foi restaurado em teste não é backup comprovado.

### 3.4. Monetização — desafio, Fundador e ativação manual (Ponto 5)

Fluxo atual, sem checkout dentro do app:

1. Página pública `/desafio` (também `/fundador`): explica o desafio
   gratuito **7 Dias para Voltar à Palavra** e captura interesse nas
   listas `challenge7`/`founder` com consentimento (LGPD), sem duplicar
   o mesmo e-mail na mesma lista (`POST /api/monetization/interest`).
2. Vendas do Fundador ficam **fechadas** até Wilquer criar o checkout
   Pix/Kiwify e definir `FOUNDER_CHECKOUT_URL` nas variáveis do back no
   Render. Sem essa variável, nenhum botão de compra aparece e nenhum
   preço é publicado como oferta ativa.
3. Depois de confirmar o pagamento fora do app, Wilquer ativa pelo
   Perfil (admin): funil + ativação manual por e-mail
   (`POST /api/monetization/admin/activate`, protegido por
   `ADMIN_EMAIL`), com auditoria de quem/quando/origem
   (`kiwify`/`pix`/`manual`). A pessoa precisa já ter conta no app com
   o mesmo e-mail.
4. Funil mínimo em `GET /api/monetization/admin/funnel` (só admin):
   interessados no desafio, interessados Fundador e ativados.

Stripe/assinatura recorrente continua adiado até haver pagantes reais.

### 3.5. Lembrete diário por notificação (Web Push) + keep-alive

Como funciona: a pessoa ativa o lembrete dentro do app (cartão na Home
após instalar/concluir algo, ou Perfil), escolhe o horário e aceita a
permissão do aparelho. O backend guarda a assinatura do aparelho e, no
horário escolhido (fuso America/Sao_Paulo), envia **um** push por dia —
só se a lição ou o devocional do dia ainda estiverem pendentes. Sem
serviço pago: Web Push padrão (VAPID). Sem `VAPID_PUBLIC_KEY`/
`VAPID_PRIVATE_KEY` no ambiente, o servidor gera o par no primeiro boot
e guarda só no banco (a privada nunca sai por API/log).

**Limitação do Render grátis:** o serviço dorme sem uso; dormindo, o
lembrete atrasa até ele acordar. Para o horário ser respeitado, Wilquer
configura o keep-alive externo (conta dele, plano grátis):

1. Criar conta em uptimerobot.com.
2. **Add New Monitor** → tipo **HTTP(s)**.
3. URL: `https://meucaminhoback.onrender.com/health`
4. Intervalo: **5 minutos**.
5. Salvar. Pronto — o `/health` é barato e não consulta o banco.

Até o keep-alive estar ativo, não prometer pontualidade do lembrete.
No iPhone, notificação só funciona com o app adicionado à Tela de
Início (iOS 16.4+); o app avisa isso na tela.

---

## 🔌 Principais endpoints da API

### Autenticação
| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/auth/register` | Cadastrar usuário |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Dados do usuário logado |

### Lições / progresso
| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/lessons/today` | Lição do dia |
| POST | `/api/lessons/:id/complete` | Completar lição (+XP) |
| GET | `/api/progress/me` | Progresso do usuário |

### Devocional / assinatura / feedback
| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/devotional/today` | Devocional do dia |
| POST | `/api/subscription/checkout` | Checkout Stripe |
| POST | `/api/subscription/webhook` | Webhook Stripe |
| POST | `/api/feedback` | Pesquisa de satisfação |

### Outros
- `/api/plans`, `/api/curiosities`, `/api/missions`, `/api/quiz`, `/api/theology`, `/api/community`, `/api/bible`
- `/health` — health check

---

## 🏗️ Infraestrutura (lançamento)

| Camada | Serviço |
|---|---|
| Frontend | Vercel / estático |
| Backend | Render |
| Banco | MongoDB Atlas |
| Pagamentos | Stripe |
| E-mail | Nodemailer + Gmail |

---

## 📱 Android (Capacitor)

Estrutura `android/` e `capacitor.config.json` já no repositório. Para abrir no Android Studio:

```bash
npx cap open android
```

Publicação na Play Console exige AAB assinado (taxa única da conta de desenvolvedor Google).

---

## 🎨 Identidade visual

| Elemento | Valor |
|---|---|
| Nome | Meu Caminho de Luz |
| Slogan | A Palavra Viva |
| Cor primária | `#297a2e` |
| Cor destaque | `#d97706` |
| Cor Premium | `#8b5cf6` |

---

## 📄 Licença

Projeto proprietário. Todos os direitos reservados.

---

> Feito com ❤️ para a glória de Deus.
