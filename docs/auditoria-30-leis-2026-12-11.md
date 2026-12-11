# MeuCaminho — teste das 30 leis + revisão de design (11/12/2026)

Base: `origin/main` em `9dc3620` (merge do PR #17). Branch `mimo/30-leis-design`.
Fontes: `meucaminho-dark-mode-30-leis.md` (spec do projeto) e
`vetraiox-check/docs/mobile-ux-30-leis.md` (as 30 leis), lidas por completo,
mais as evidências ao vivo de 11/12/2026 (/desafio e /fundador com contraste
baixo, Home com zeros/pendências falsas, "1 dias", Bíblia 0% com 3/1189,
aviso de ofensiva incoerente, Extras claro fraco, banner cobrindo conteúdo,
missão mensal com descrições diferentes).

Método: auditoria de código tela a tela (Home, Bíblia, Devocional,
Categorias, Extras/Review, Comunidade, Perfil, Premium, Desafio/Fundador,
Termos/Privacidade, Login/Cadastro/Recuperar), contraste WCAG calculado
para cada cor alterada, correções no mesmo PR. Identidade verde/âmbar e
visual Duolingo/YouVersion mantidos; nenhum mascote novo; nenhum preço,
resultado ou progresso inventado — progressos decorativos encontrados foram
trocados por dados reais ou removidos.

Resultado após as correções: **18 leis passam, 12 parciais, 0 falhas**.

**Evolução visual (11/12/2026, branch `mimo/evolucao-visual`, aprovada por
Wilquer):** Home reorganizada em seções (Hoje / Continuar / Caminhar junto),
bottom nav reduzida de 6 para 5 itens, ícones SVG inline no lugar de emojis
funcionais, cards-lista como botões de verdade e snap nos chips horizontais.
Novo resultado: **24 leis passam, 6 parciais, 0 falhas** (parciais restantes:
9, 10, 13, 15, 24 e 30 — ver tabela).
"Parcial" = funciona, mas com pendência explícita na tabela. Este teste é de
código + build; o reteste visual em aparelho (claro/escuro, modo avião)
continua com o agente principal/Wilquer após o merge.

## Tabela lei → resultado → correção/pendência

| # | Lei | Resultado | Evidência e correção |
|---|-----|-----------|----------------------|
| 1 | Jakob — padrões familiares | Passa | Bottom nav, cards, chips e trilha estilo Duolingo/YouVersion mantidos em todas as telas. |
| 2 | Fitts — alvos grandes/perto do polegar | Passa | Regra global `button{min-height:44px}`, bottom nav 56px, nós da trilha 44px. Evolução visual: cards-lista de Curiosidades, Vídeos, Review e Teologia viraram `<button>` com `aria-label` e alvo ≥44px; toggles do Perfil idem com `aria-pressed`. |
| 3 | Hick — poucas opções | Passa | Evolução visual: bottom nav reduzida de 6 para 5 itens (Início, Categorias, Bíblia, Extras, Perfil) com estado ativo em pílula. A Ofensiva saiu da barra e continua acessível pelo contador de ofensiva (link ≥44px) e pela ação rápida da Home; rota `/streak` intacta, nenhuma tela órfã. Ressalva: Extras mantém muitas abas internas. |
| 4 | Miller — chunking | Passa | Home em blocos (versículo, lição, missões, ações), Bíblia por livro/capítulo, Perfil em seções. |
| 5 | Tesler — complexidade no sistema | Passa | Última tradução/livro/capítulo lembrados, ONBV baixada visível, defaults sensatos; nada novo a digitar. |
| 6 | Doherty — feedback <400ms | Passa | Home não mostra mais "0 XP hoje"/pendências falsas: skeleton `role="status"` em missões, versículo, lição e liga semanal; erro de carga vira mensagem, não zero. |
| 7 | Zeigarnik — incompleto visível | Passa | Aviso de ofensiva agora diz exatamente o que falta (devocional, lição ou ambos) e some quando o dia está completo; missões refletem o estado real. |
| 8 | Von Restorff — destaque no crítico | Passa | CTA primário verde cheio; status sempre com texto/ícone junto da cor (✓, "bloqueada", "concluída"). |
| 9 | Serial Position | Parcial | Ordem da bottom nav mantida (Início primeiro); não há dados de uso para reordenar com evidência. |
| 10 | Peak-End | Parcial | Conclusão de lição/devocional tem feedback e compartilhar; sem celebração dedicada auditada neste PR. |
| 11 | Aesthetic-Usability | Passa | "1 dia" (plural corrigido em Home/Perfil/compartilhar/calendário), Bíblia 3/1189 = "0,3%", missão mensal com descrição única, fontes mínimas 11px. |
| 12 | Goal-Gradient — progresso visível | Passa | Progressos falsos removidos: missão mensal sem 5/8 inventado, Categorias sem "Unidade 3"/"10 unidades"/10% decorativos — agora % real da API/trilha. |
| 13 | Pareto — 3 fluxos principais | Parcial | Home, Bíblia e Devocional auditados e corrigidos em código; falta o passe visual em aparelho físico. |
| 14 | Parkinson — poucos campos | Passa | Login/Cadastro/Recuperar/Desafio em 1 coluna, campos 16px (sem zoom do iOS) e 48px de altura. |
| 15 | Postel — tolerante na entrada | Parcial | `autocomplete`/`type=email` no Desafio e autenticação; busca tolerante não foi o foco deste PR. |
| 16 | Occam — remover ruído | Passa | Evolução visual: Home em três seções com respiro e títulos (Hoje: versículo, missões, lição e aviso; Continuar: ações rápidas; Caminhar junto: desafio, compartilhar, missão mensal e em dupla). Card "Versão de Teste" virou nota discreta no fim. Nenhuma funcionalidade removida. |
| 17 | Chunking — agrupar dados | Passa | Categorias por Testamento, Extras por módulo, conquistas por medalha. |
| 18 | Proximidade Gestalt | Passa | Rótulo acima do campo e erro junto do formulário em autenticação/Desafio; `aria-label` onde só havia placeholder. |
| 19 | Similaridade | Passa | Tokens únicos (`--muted`, `--success-text`, `--info-text`, variantes escuras de módulo) substituem cores soltas repetidas. |
| 20 | Região Comum | Passa | Cards com borda completa; `--border` claro reforçado (alpha .08 → .16). |
| 21 | Continuidade — scroll com snap | Passa | Evolução visual: classe `.chip-row` com `scroll-snap-type: x proximity` aplicada aos chips de Extras, Curiosidades, Vídeos (conteúdo e livro) e Bíblia; chips de filtro ganharam `aria-pressed`. |
| 22 | Fechamento — bordas completas | Passa | Banner de instalação reserva espaço de rolagem e respeita safe-area: não cobre mais o fim do conteúdo nem a bottom nav. |
| 23 | Figura/Fundo — contraste | Passa | Ver tabela de contrastes abaixo; textos secundários, pills, avatares e gradientes recalculados nos dois temas. |
| 24 | Prägnanz — formas simples | Parcial | Evolução visual: componente `Icon` (SVG inline, traço consistente, `currentColor`, `aria-hidden`) substitui emojis funcionais na bottom nav, Home (ações rápidas, compartilhar, desafio, missões), contador de ofensiva, Curiosidades e menu do Perfil. Pendência: emojis restantes em conteúdo/módulos de Extras e telas secundárias. |
| 25 | Zona do Polegar | Passa | Ações primárias embaixo/full-width; banner acima da bottom nav com safe-area. |
| 26 | Alvo de toque 44px | Passa | Global para botões/inputs/links principais, fechar modal/banner 44px, checkbox/radio 20px com rótulo clicável. Evolução visual: cards `div onClick` eliminados (Curiosidades/Vídeos/Review/Teologia/Perfil). Ressalva: links dentro de frase (Termos/Privacidade no rodapé do login) seguem no tamanho do texto. |
| 27 | Safe Area | Passa | `viewport-fit=cover`, safe-area em App/BottomNav e agora também no banner de instalação. |
| 28 | Revelação Progressiva | Passa | Categorias expandem sob demanda e Extras usa abas. Evolução visual: Home hierarquizada — o dia primeiro (versículo/missões/lição), secundário agrupado abaixo com títulos; nada escondido de forma enganosa. |
| 29 | Visibilidade do Estado | Passa | Skeleton/erro em vez de estado falso; "Baixadas neste aparelho", favorito e histórico visíveis na Bíblia; liga não some mais durante a carga. |
| 30 | Acessibilidade WCAG | Parcial | Contraste ≥4,5:1 recalculado, `:focus-visible`, `prefers-reduced-motion`, `aria-pressed`/`aria-expanded`/`aria-label` onde faltavam, status nunca só por cor. Evolução visual: ícones decorativos com `aria-hidden`, cards semânticos e toggles com `aria-pressed`. Pendência: teste com leitor de tela/aparelho físico. |

## Contrastes calculados (WCAG 2.1) — antes → depois

| Uso | Antes | Depois |
|-----|-------|--------|
| `--muted` claro sobre fundo `#f8fafb` | `#64748b` 4,55:1 (fraco ao vivo) | `#52657a` 5,73:1 |
| Sucesso como texto no claro | `#059669` 3,77:1; `#10b981` 2,54:1 | `--success-text #047857` 5,48:1 (dark `#34d399`) |
| Pills de Extras, branco sobre cor do módulo | céu 2,77:1, teal 3,74:1, âmbar 2,15:1, vermelho 3,76:1, laranja 2,80:1 | variantes escuras nos dois temas: 5,02–6,47:1 |
| Texto de módulo em Extras/Categorias/Curiosidades/Vídeos/Missões | cores claras como texto (2,15–3,76:1) | variante escura no claro, cor viva legível no escuro |
| Avatares do ranking | branco sobre ouro 2,10:1, prata 1,82:1, bronze 3,14:1, âmbar 3,19:1 | texto `#111827`: 5,57–9,75:1 |
| Banner de instalação | branco sobre gradiente até 4,37:1, texto 11px com opacidade | gradiente `#14532d→#166534`, texto 12px sem opacidade |
| Card "Versão de Teste" (Home/Perfil) | gradiente verde translúcido + opacidade | sólido `#14532d→#166534`, sem opacidade |
| Missão em destaque | branco sobre `#fbbf24→#d97706` (falha) | branco sobre `#b45309→#92400e` (5,02–7,09:1) |
| Azul de informação (calendário/modal) | `#3b82f6` 3,68:1 | `--info-text #1d4ed8` 6,70:1 (dark `#93c5fd`) |
| Cinza fixo em Sobre | `#94a3b8` 2,56:1 | `var(--muted)` |

Correções estruturais junto: fundos translúcidos com concatenação de alfa
em `var()` (CSS inválido, ex.: `${accent}1a`) viraram `color-mix(...)`;
`manifest.webmanifest` com `background_color` igual ao fundo do app
(`#f8fafb`) — o `theme_color` do manifest é estático por natureza; quem
troca com o tema é a meta `theme-color` atualizada por JS no `index.html`.

## Correções por tela (resumo)

- **Home:** skeleton de versículo/missões/lição, sem zeros falsos; lembrete
  só com estado conhecido e dizendo o que falta; missão mensal honesta;
  compartilhar e ações rápidas com alvo ≥44px.
- **Bíblia:** já usava tokens; fonte mínima 11px. Offline/favoritos/
  histórico do PR #11/#12 intactos.
- **Devocional:** referência sem opacidade; compartilhar com rótulos 11px.
- **Categorias:** cores legíveis, nós 44px, cabeçalho é botão
  (`aria-expanded`), atalhos reais com progresso real.
- **Extras/Review:** pills/botões/textos com variante escura nos dois
  temas, abas 44px com `aria-pressed`, `color-mix` válido.
- **Comunidade:** avatar legível, liga com skeleton em vez de sumir.
- **Perfil:** plural, percentual <1% com casa decimal, card de teste sólido,
  conquistas com título de medalha legível e bloqueada sem apagar o texto.
- **Premium:** selo 11px, botão desativado legível, voltar com alvo 44px.
  Nenhum preço/oferta alterado.
- **Desafio/Fundador:** `--muted` mais forte, inputs 16px/48px com
  `aria-label`, opções 48px, links 44px, status de sucesso legível.
- **Termos/Privacidade:** já em tokens; sem alteração de conteúdo.
- **Login/Cadastro/Recuperar:** inputs 16px/48px, links principais 44px.

## Testes

- Novos: `frontend/tests/format.test.js` (plural, percentual <1%, aviso de
  ofensiva, estado inicial loading) sobre `frontend/src/utils/format.js`.
- Frontend: `node --test tests/*.test.js` — 31/31 passando.
- Build: `npm run build` — OK (144 módulos).
- `node --check` nos JS alterados/novos — OK.
- Backend não foi tocado; `npm test` do backend não se aplica.

## Pendências assumidas

1. Emojis restantes em conteúdo/módulos de Extras e telas secundárias
   (lei 24) — próxima passada de iconografia.
2. Reteste visual em aparelho: claro/escuro, banner, safe-area real,
   leitor de tela e modo avião (este último já era pendência do Ponto 2).
