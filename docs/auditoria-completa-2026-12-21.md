# Auditoria completa — MeuCaminho (21/12/2026)

Ordem de Wilquer: "Revise ele todo em busca de irregularidades, utilize as
skills instaladas". Base: `main` em `568ab63` (merge do PR #41). Skills
aplicadas como método (nenhum script de skill executado): security-review,
production-audit, web-perimeter-owasp-2025-audit, backend-patterns,
click-path-audit, frontend-patterns, e2e-testing, code-quality-local,
react-performance, seo, polimento-visual, design-sem-cara-de-ia,
texto-claro-ste80.

Contagem: **0 crítico incondicional, 8 alto, 14 médio, 15 baixo.**
Corrigidos neste PR os defeitos provados e seguros. O restante está
listado com a decisão necessária — nada de preço, oferta ou conteúdo
teológico foi alterado.

## Alto

| # | Achado | Estado |
|---|---|---|
| A1 | Admin por e-mail sem verificação de posse: cadastro público com o e-mail de `ADMIN_EMAIL` promovia a admin (`backend/routes/auth.js`). | **Corrigido**: promoção só no login de conta já existente; papel reconciliado com a env (rebaixa quem não é mais admin); monetização sem `ADMIN_EMAIL` fecha de verdade. Resta a Wilquer confirmar que a conta do `ADMIN_EMAIL` já é dele. |
| A2 | Sem `trust proxy`: atrás do Render, `req.ip` é o do proxy e o rate limit de login virava balde global (um atacante trancava o login de todos). | **Corrigido**: `app.set('trust proxy', 1)`. |
| A3 | PWA cacheava respostas autenticadas da API por 7 dias (`frontend/vite.config.js`), chave por URL — vazava entre contas no mesmo aparelho após logout. | **Corrigido**: `/api/*` é `NetworkOnly`. |
| A4 | Premium nunca expirava: `isPremium()` ignorava `subscriptionExpires`; webhook Stripe não trata cancelamento/inadimplência. | **Corrigido em parte**: `isPremium` respeita expiração (lifetime não expira). Eventos de cancelamento do Stripe: pendente (venda fechada; fazer antes de abrir). |
| A5 | Push aceitava endpoint https arbitrário (SSRF/spam pelo servidor), sem teto de assinaturas. | **Corrigido**: allowlist de provedores push + teto de 10 aparelhos. Rate limit em subscribe/test: pendente menor. |
| A6 | XP farmável: celebrar (+5) e completar missão (+50) creditavam a cada chamada, sem idempotência (`missions.js`, `community.js`). | **Corrigido**: uma vez por alvo/dia (celebrar) e uma vez por missão; celebrar exige amizade. |
| A7 | Compartilhamento do devocional apontava para `verbovivo.app`, domínio que não é o do app. | **Corrigido**: `meucaminho.onrender.com`. |
| A8 | Botões destrutivos ilegíveis no escuro (2,77:1): "Sair da conta" e "Excluir definitivamente" com branco sobre `--danger` claro. | **Corrigido**: token `--on-danger` por tema. |

## Médio

- **M1 Refresh deslizante sem revogação** (JWT 7d renovável para sempre;
  trocar senha não invalida tokens). Pendente: `tokenVersion` + teto
  absoluto — mexe em sessão de todo mundo, decidir com Wilquer.
- **M2 Feedback**: HTML sem escapar no e-mail ao dev + 500 após salvar
  sem `EMAIL_*` (usuário duplicava). **Corrigido**: escape + e-mail
  best-effort, sucesso após salvar.
- **M3 Webhook Stripe não idempotente** (reentrega duplica assinatura e
  empurra expiração; sem checar `payment_status`). Pendente, antes de
  abrir venda.
- **M4 Exclusão de conta incompleta**: `PlanActivation` por e-mail,
  `TheologyUnit.completedBy`. **Corrigido** (inclui anonimizar
  `activatedBy`). Retenção em backup/log/Stripe não declarada na
  política: pendente de texto.
- **M5 Busca de usuários com regex do cliente** (ReDoS/enumeração) e
  amigo inexistente virando 500. **Corrigido**: regex escapada, teto de
  60 chars, existência conferida.
- **M6 LGPD**: aceite de termos não gravado (sem prova de consentimento),
  política não cobre user-agent/nome público/Google Fonts/YouTube, lista
  de interesse aceita e-mail de terceiro sem confirmação. Pendente:
  gravar aceite+versão, completar política, double opt-in.
- **M7 Sem `render.yaml`**: `NODE_ENV`, headers do front estático e
  comandos vivem só no painel. Sem `NODE_ENV=production`, CORS abre e
  erro 500 vaza detalhe. Pendente: versionar manifesto ou falhar boot.
- **M8 Backup manual sem agendamento/criptografia/teste de restore**
  (Atlas M0 sem backup automático). Pendente de decisão/rotina.
- **M9 Scheduler de lembretes** carrega todos os usuários a cada 60s;
  sem retry no dia se o envio falha; boot espera DB+sync antes de abrir
  a porta; sem graceful shutdown. Pendente (escala atual tolera).
- **M10 SEO das páginas públicas**: sem OG/canonical/robots/sitemap;
  SPA sem título por rota. **Corrigido em parte**: OG/Twitter/canonical
  no `index.html`, `robots.txt` e `sitemap.xml`. Título por rota e
  prerender: pendente.
- **M11 Recursos Premium sem marca de planejado que não existem**
  (congeladores ilimitados, devocionais exclusivos, sem anúncios).
  **Corrigido**: rotulados "(planejado)" como os demais. Preço/oferta
  intactos.
- **M12 Devocionais**: 42 de 90 textos sem edição confirmada (ARC 1911 ×
  ACF), card da Home sem rótulo de versão. Decisão de Wilquer pendente
  (conhecida); rótulo "(Almeida)" já honesto na tela do devocional.
- **M13 Contraste Extras no escuro**: Arqueologia 2,87:1, Lexicon
  4,37:1, Vídeos 4,34:1. Pendente (mesmo padrão em Categorias).
- **M14 Formulários sem `htmlFor`** (login/cadastro/recuperação) e
  estrelas de avaliação sem nome acessível/alvo estreito.
  **Corrigido**: labels associados; estrelas com `aria-label`,
  `aria-pressed` e alvo de 44px.

## Baixo (registrados, sem correção nesta rodada salvo indicação)

- CORS de produção aceita localhost; CSP com `style-src 'unsafe-inline'`
  e `img-src https:`; enumeração de e-mail no cadastro (409).
- PATCH /me sem validação — **corrigido** (nome com teto, `runValidators`).
- Sem rate limit global; cache de capítulo sem teto de entradas.
- Timeouts: `GET /api/bible/translations` sem timeout — **corrigido**;
  SMTP e Stripe sem timeout configurado; axios do front sem timeout.
- Logs com e-mail/IP; `backend/verify-login.js` e
  `backend/start-memory-backend.js` mortos com segredo de teste fixo —
  remover ou travar por `NODE_ENV` (deleção fora do snapshot deste PR).
- Seed depende de `NODE_ENV` para a trava; demo com senha fraca no
  banco alvo.
- Dependências: majors atrasadas (stripe 14, nodemailer 6, vite 5,
  react 18), sem Dependabot, **CI não roda testes do backend**,
  `tailwindcss`/`postcss`/`autoprefixer`/`workbox-window` mortos no
  front. `npm audit` não rodado nesta rodada (proxy já bloqueou antes).
- Env documentada × usada: `DEVOTIONAL_API_URL` morta — **removida do
  exemplo**; README omite variáveis novas na tabela principal.
- Qualidade: `Bible.jsx` com 2.334 linhas; sem code splitting
  (`React.lazy` ausente) — bundle único; 1 `console.log` no front
  (compartilhamento cancelado); catches vazios só em storage (ok);
  nenhum mock disfarçado de real encontrado; índices Mongo presentes
  nas coleções quentes (XpEvent, BibleHistory, annotations, favoritos).
- Página antiga `/videos` ainda roteada com links de busca do YouTube e
  "assistido" por clique — a experiência nova vive em Extras; decidir
  redirecionar/aposentar.
- Português/termos: "Backend indisponível" exposto ao usuário;
  "Review"/"Lexicon" em inglês; "ofensiva" × "sequência"; erros via
  `alert()` em poucos pontos; emoji como ícone funcional restante fora
  de Home/BottomNav; headings sem h1 em várias telas.

## Verificado e certo

Segredos reais fora da árvore (histórico do git não varrido); bcrypt,
reset com token em hash e uso único; PATCH com allowlist; rotas admin
com auth; Helmet/CSP; sem `dangerouslySetInnerHTML`/upload; anotações
com checagem de dono; seed travado; webhook verifica assinatura; push
remove assinatura morta e não expõe chave privada; venda fechada
honesta com preços consistentes; 7 versões com licença/atribuição na
tela; offline com integridade por cobertura; notificações com estado
real; contraste dos tokens principais; foco visível e
`prefers-reduced-motion`; alvos de 44px como regra; mobile 390px sem
largura fixa estourando (por código).

## Não verificado (precisa de Wilquer/acesso)

Valores reais de env no Render (`NODE_ENV`, força do `JWT_SECRET`,
conta do `ADMIN_EMAIL`), headers reais do front estático, plano/backup
do Atlas, CVEs, segredos no histórico, probe ao vivo no domínio,
overflow e prompt de instalação em aparelho real.
