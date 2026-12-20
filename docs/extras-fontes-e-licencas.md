# Extras aprofundado — fontes, licenças e limites

Tudo é exibido **dentro do app**. Nenhuma fonte vira link de saída para o
usuário; a atribuição aparece em texto pequeno quando a licença exige.
Única referência externa aceita por Wilquer: **BibleProject** (vídeo).

## 1. Estudo de palavra original (Lexicon)

| Fonte | Uso | Licença | Limites / fallback |
| --- | --- | --- | --- |
| Strong's Hebrew/Greek Dictionaries (James Strong, 1890/1894), edição JS do Open Scriptures (`raw.githubusercontent.com/openscriptures/strongs/master/hebrew/strongs-hebrew-dictionary.js` e `.../greek/strongs-greek-dictionary.js`) | Definição clássica, transliteração, origem e traduções KJV da palavra | Texto original em domínio público; edição Open Scriptures **CC-BY-SA** (atribuição exibida na tela) | Cache de 24h no backend; se cair, o estudo continua com o conteúdo autoral em português e aviso honesto |
| bible-api.com, tradução `arc1911` (Almeida Revista e Corrigida, Lisboa, 1911) | Versículo de exemplo da palavra | **Domínio público** | API gratuita com limite de 15 requisições/30s por IP; cache de 6h no backend; fallback com aviso, sem texto inventado. Usar a **API parametrizada** `/data/arc1911/LIVRO/CAP` — a User Input API (`/genesis 1:1?translation=arc1911`) responde 404 para a maioria dos livros nessa tradução (verificado em 11/12/2026) |
| Conteúdo autoral do app | Significado resumido, nota e quiz em português | Próprio | — |

XP: **+15 XP** por palavra concluída no quiz, uma única vez por palavra
(idempotente, fonte `word-study`).

## 2. Estudos teológicos (Review)

Catálogo ampliado de 4 para 8 estudos (Isaías 40:31, Mateus 5:3–10,
Filipenses 4:6–7, Hebreus 11:1), mesmo padrão: texto ARC 1911 via
bible-api.com (domínio público), fallback Midvash/ONBV já existente,
contexto/léxico/reflexões autorais. XP inalterado: **+30 XP** por estudo.

## 3. Vídeo BibleProject dentro do app

- Canal oficial **BibleProject - Português** (@BibleProject-Português) no
  YouTube; IDs conferidos na fonte em 11/12/2026 (Gênesis 1-11 e 12-50,
  Salmos, Isaías 40-66, Mateus 1-13, João 1-12 e 13-21, Romanos 5-16,
  Filipenses, Hebreus).
- Reprodução pelo **player incorporado oficial do YouTube** em iframe
  `youtube-nocookie.com` (modo de privacidade aprimorada), conforme a ajuda
  oficial do YouTube para incorporação. Nada é baixado nem re-hospedado;
  nenhum contorno de restrição de embed. Se um vídeo deixar de permitir
  incorporação, o próprio player mostra o aviso dentro da janelinha.
- O iframe só é criado quando a pessoa toca para assistir (carregamento
  preguiçoso): nada carrega nem rastreia antes do toque.
- Contexto: na leitura da Bíblia (livro/capítulo) e nos estudos do Review,
  como extra depois da passagem — assistir e voltar sem sair do app.
- XP: **+10 XP** ao marcar como assistido, uma única vez por vídeo
  (idempotente, fonte `bibleproject-video`). Registra a ação no app, sem
  fingir medição de atenção ou tempo assistido.

## Fontes avaliadas e não usadas

- **Sefaria**: textos com licenças variadas por obra; sem ganho claro para
  hebraico/grego bíblico em português neste escopo. Não usado.
- **Referências cruzadas OpenBible.info (CC BY 4.0)**: entrou na rodada
  Extras profundidade 2 (ver seção 4 abaixo).
- **ACF e traduções modernas protegidas**: não usadas (decisão ARC 1911 ×
  ACF segue pendente; devocionais rotulados só "Almeida").

## Correção de 11/12/2026 (indisponibilidade no Lexicon)

Definição Strong's e versículo de exemplo apareciam indisponíveis em
produção por dois endereços errados, não por queda das fontes:

1. O dicionário Open Scriptures é `strongs-*-dictionary.js`; o código
   pedia `.json`, que não existe no repositório (404).
2. O versículo era pedido pela User Input API da bible-api.com, que dá
   404 na ARC 1911 para a maioria dos livros; a API parametrizada
   `/data/arc1911/LIVRO/CAP` responde o capítulo e o backend filtra os
   versículos. O Review usa o mesmo caminho (`backend/utils/bibleApi.js`).

Fontes e licenças não mudaram: Strong's domínio público na edição Open
Scriptures CC-BY-SA (atribuição na tela) e ARC 1911 domínio público.
Nenhum link de saída foi criado; a atribuição exibida é a dessas fontes.

## 4. Referências cruzadas na leitura (Extras profundidade 2)

- Fonte: **OpenBible.info Bible Cross References (CC BY 4.0)** — ~344 mil
  relações versículo a versículo, vindas principalmente do Treasury of
  Scripture Knowledge (domínio público) com votos da comunidade. Arquivo
  TSV oficial redistribuído no GitHub (meichthys/bible_databases,
  `cross_references.txt`, cabeçalho CC-BY no próprio arquivo).
- Servir sem pesar o Render free: o backend busca o arquivo (~8 MB) uma
  vez, indexa só as 8 melhores referências por versículo (votos
  positivos) e cacheia por 7 dias; o texto das 5 primeiras vem da ARC
  1911 (domínio público) com cache de 6h. Primeira chamada após deploy
  leva alguns segundos (skeleton na tela); se a fonte cair sem cache, a
  tela mostra indisponibilidade honesta, sem referência inventada.
- UX: tocar num versículo → “Passagens relacionadas”; tocar numa
  referência abre a passagem na Bíblia do app. Atribuição OpenBible.info
  exibida em texto pequeno. Sem XP nesta função.

## 5. Curiosidades com fonte e busca livre no Strong's

- Curiosidades: catálogo autoral em que cada item nasce de passagem ARC
  1911 (domínio público) e/ou palavra do Strong's/Open Scriptures
  (CC-BY-SA), com fonte citada, aprofundamento, ligação para o Lexicon e
  quiz de **+10 XP** uma única vez por curiosidade (idempotente, fonte
  `curiosity`). Os textos antigos atribuídos a “Got Questions” e o mock
  do frontend sem fonte verificável foram removidos.
- Busca livre no Strong's: qualquer número H/G ou transliteração nos
  mesmos dicionários Open Scriptures já licenciados (cache de 24h),
  definição clássica dentro do app com atribuição. **Sem XP** fora do
  catálogo, para não virar farm.

## 6. Trilha de Teologia

De 1 para **7 lições** na categoria `teologia` do catálogo de lições
(João 1, Mateus 28, Efésios 2, Hebreus 11, Atos 2 ×2, Romanos 8),
sincronizadas na inicialização do backend sem apagar progresso. Mesmo
fluxo estudo-antes-de-concluir, passagem ARC 1911/ONBV rotulada, dica de
grego com número Strong quando completa e **+20 XP** uma vez por lição.
Estudo guiado a partir da passagem — doutrina apresentada como estudo e
reflexão, não como fato fechado. A página antiga de unidades mock com
paywall falso e XP por endpoint inexistente foi substituída pela trilha
real.

## Traduções da leitura e do comparar (auditoria de 18/12/2026)

O comparar chegou a mostrar 4 colunas (ONBV × Almeida 1911 × ARC
Lisboa 1911 × Bíblia Livre). Causa: o filtro do catálogo aceitava
qualquer item da fonte com "1819" ou "1911" no id/nome. Catálogo real
da Midvash verificado em 18/12/2026
(`GET api.midvash.com/v1/versions?language=pt-BR`, 7 versões em pt):

| id na fonte | Nome na fonte | Licença declarada pela fonte | Decisão |
| --- | --- | --- | --- |
| `onbv` | Open Nova Bíblia Viva | CC BY-SA 4.0 (Biblica) | Mantida, rótulo exato |
| `arc1911` (bible-api.com) | Almeida Revista e Corrigida (Lisboa, 1911) | Domínio público | Mantida, rótulo exato |
| `almeida-livre` | Bíblia Livre (Almeida 1819) | CC BY 4.0 Brasil, menção obrigatória da obra; atualizada da Almeida de 1819 | Mantida **com o rótulo exato** "Bíblia Livre (Almeida 1819)" no seletor, na leitura e no comparar |
| `alm1911` | Almeida 1911 | Domínio público (Revista e Corrigida, edição de 1911) | **Retirada**: é a mesma edição da ARC Lisboa 1911 já exibida — era coluna duplicada no comparar |
| `bpm`, `nva`, `blpt`, `tft` | — | Licenças livres declaradas | Fora do catálogo: não foram auditadas para este app; entrar exige decisão e registro aqui |

O catálogo agora é allowlist explícita por id
(`backend/utils/bibleTranslations.js` e
`frontend/src/utils/readingExperience.js`), com nome canônico nosso.
ACF, NVI, NVT e demais traduções protegidas continuam fora.

## 7. Estrutura de leitura visual — títulos, referências e palavras de Jesus

- Correção de rota (20/12/2026, reteste do PR #33): a primeira versão
  buscava a estrutura no USFM da ONBV no eBible.org, mas o zip real
  dessa edição **não traz os marcadores** — conferido no arquivo:
  0 `\r`, 0 `\wj` e um único `\s1` na Bíblia inteira. Mateus 27 abria
  sem título e sem vermelho, só com a atribuição no fim. O zip em si
  é íntegro (sem data descriptor); o parser também ganhou leitura pelo
  central directory para zips com data descriptor.
- Fontes que trazem a estrutura em português, conferidas nos zips
  reais do eBible.org em 20/12/2026:
  - **Títulos de seção (Novo Testamento)**: *A Bíblia Sagrada,
    Tradução para Tradutores* (`portft_usfm.zip`), © Ellis W. Deibler
    Jr., **CC BY-SA**, redistribuível. São 2.494 marcadores `\s1`,
    em pares referência do trecho + "TEMA: ..."; a tela mostra só o
    tema, sem o prefixo — adaptação indicada na atribuição. É NT
    apenas: capítulo do Antigo Testamento não ganha título inventado.
  - **Palavras de Jesus**: *Bíblia Portuguesa Mundial*
    (`porbrbsl_usfm.zip`), **domínio público**. São 4.580 marcadores
    `\wj` de Mateus a Apocalipse; a rota serve versículo e trecho.
  - **Linha de referências sob o título**: referências relacionadas
    do OpenBible.info (CC BY 4.0, seção das referências cruzadas),
    rotuladas como "Referências relacionadas", nunca como paralelas
    editoriais de uma edição que não as traz.
- Atribuição exibida na tela, só quando título ou vermelho realmente
  aparece (texto pequeno, sem link de saída): "Títulos de seção
  adaptados de A Bíblia Sagrada, Tradução para Tradutores, © Ellis W.
  Deibler Jr., sob licença CC BY-SA, via eBible.org. Palavras de
  Jesus identificadas pela Bíblia Portuguesa Mundial (domínio
  público), via eBible.org. Referências relacionadas: OpenBible.info,
  sob licença CC BY 4.0."
- Servir sem pesar o Render free: o backend busca os dois zips uma
  vez, descompacta sem dependência nova (local file headers ou
  central directory + `zlib.inflateRawSync`, com limites defensivos
  de tamanho) e cacheia a estrutura indexada por livro/capítulo por
  7 dias em memória. Uma fonte fora do ar não derruba a outra; as
  duas fora sem cache → `status: 'unavailable'` e a tela omite a
  estrutura, sem inventar título nem trecho.
- Vermelho no front: se o trecho `\wj` casa com o versículo exibido,
  pinta o trecho; se a tradução exibida difere (ONBV, ARC 1911),
  pinta a fala entre aspas daquele versículo já identificado como
  fala de Jesus. Narração fora das aspas nunca é pintada; versículo
  sem aspas e sem casamento fica sem vermelho.
- Limites honestos: sem títulos no Antigo Testamento por falta de
  fonte licenciada em português com `\s1` (ONBV, Bíblia Livre e
  Bíblia Livre Para Todos conferidas: nenhum marcador útil); título
  sem versículo seguinte no livro é descartado, por não ter posição
  na leitura.
- Por que uma fonte nova: as fontes atuais do texto não trazem esses
  dados (verificado em 20/12/2026) — a Midvash ONBV devolve só
  `verses[]` em texto puro e a bible-api.com ARC 1911 também. Sem
  estrutura, não há título de seção em itálico, linha de referências
  paralelas nem palavras de Jesus em vermelho como nos apps de
  referência.
- Fonte: **USFM da própria ONBV no eBible.org**
  (`https://ebible.org/Scriptures/poronbv_usfm.zip`) — Biblica Open
  Nova Bíblia Viva, **CC BY-SA 4.0**, atribuição obrigatória. Os
  títulos de seção do USFM são mantidos nessa edição (evidência:
  openstudy.bible/attribution/pt-poronbv-bib-2010; URL e licença
  confirmadas em simplestudybible.com/attributions).
- O que é usado, e só isso: `\s1`/`\s2` (título de seção, com o nível),
  `\r` (referências paralelas logo após o título) e `\wj...\wj*`
  (trechos das palavras de Jesus por versículo). O texto do capítulo
  continua vindo das rotas de leitura existentes; a rota
  `GET /api/bible/structure/:book/:chapter` serve só essa estrutura
  editorial da ONBV, sem texto bíblico novo além dos trechos `\wj` da
  própria ONBV.
- Atribuição exibida na tela (texto pequeno, sem link de saída):
  "Títulos de seção, referências paralelas e palavras de Jesus: Open
  Nova Bíblia Viva (ONBV), © Biblica, Inc., sob licença CC BY-SA 4.0,
  via eBible.org".
- Servir sem pesar o Render free: o backend busca o zip uma vez,
  descompacta sem dependência nova (local file headers +
  `zlib.inflateRawSync`, métodos store/deflate, com limites
  defensivos de tamanho do zip, de cada arquivo e do total) e cacheia
  a estrutura indexada por livro/capítulo por 7 dias em memória, mesmo
  padrão das referências cruzadas. Rede ou parse falhando sem cache →
  `status: 'unavailable'` e a tela omite a estrutura, sem inventar
  título nem trecho.
- Limites honestos: se o USFM da fonte não trouxer algum marcador
  (por exemplo, um livro ou capítulo sem `\wj`), a tela simplesmente
  omite aquele elemento — nada é inferido do texto. O trecho vermelho
  só é aplicado no front quando o texto do `\wj` casa com o versículo
  exibido (a estrutura é da ONBV; se a pessoa está lendo outra
  tradução, o casamento pode não acontecer e o versículo fica sem
  vermelho, em vez de pintar trecho errado). Título de seção sem
  versículo seguinte no livro é descartado, por não ter posição na
  leitura.

## 8. Versões abertas adicionais (BPM, NVA, BLPT, TFT) — 20/12/2026

Verificado ao vivo em `GET api.midvash.com/v1/versions?language=pt-BR`
(campo `copyright`, `hasOldTestament/hasNewTestament`, totais) e em
capítulo real (`/v1/{versão}/genesis/1` e `/matthew/1`):

| id | Nome | Licença (fonte) | Cobertura | Atribuição exibida |
|---|---|---|---|---|
| `bpm` | Bíblia Portuguesa Mundial | Domínio público (eBible.org) | AT+NT, 66 livros, 1.189 cap. | Nome + domínio público + "tradução ainda em revisão" |
| `nva` | Bíblia Nova Versão de Acesso Livre | CC BY-SA 4.0, baseada na Unlocked Literal Bible | AT+NT, 66 livros, 1.189 cap. | Nome + CC BY-SA 4.0 + base/fonte |
| `blpt` | Bíblia Livre Para Todos | © 2022 Free Bible Ministry, CC BY-SA 4.0 | **Só NT**, 27 livros, 260 cap. (Gênesis 1 = 404 na fonte) | Nome + © + CC BY-SA 4.0 |
| `tft` | Tradução para Tradutores | © 2018 Ellis W. Deibler, Jr., CC BY-SA 4.0 | **Só NT**, 27 livros, 260 cap. (Gênesis 1 = 404 na fonte) | Nome + © + CC BY-SA 4.0 |

- BPM é rascunho em revisão: rotulada assim no seletor, no nome
  canônico e na atribuição. BLPT/TFT rotuladas "só o Novo Testamento"
  no seletor/nome; seletor de livros, download, busca e comparar não
  fingem AT, e o backend responde `TRANSLATION_NT_ONLY` para livro do
  AT nessas versões.
- Estrutura de títulos/paralelas/vermelho continua sendo da ONBV
  (§7); nas versões novas ela só aparece se o trecho casar com o texto
  exibido, sem promessa.
- Fora, por licença de editora: NVI, ARA, ACF, NAA, NTLH, NVT e
  congêneres. Repositório público com esses textos não licencia o uso;
  caminho oficial seria API.Bible (plano grátis é não comercial).
- Versificação da NVA (conferido na fonte em 20/12/2026): em
  Gênesis 1, o versículo 1 servido pela Midvash já inclui o começo
  do que outras versões põem no versículo 2, e o versículo 2 segue
  a partir daí. É a fatiamento/versificação da própria fonte, não
  defeito nosso: o texto é exibido como servido, sem "corrigir" a
  tradução. No comparar, a coluna NVA pode parecer adiantada em
  relação às demais nesse ponto.
- Atribuição exibida vem sempre do catálogo allowlist (nome,
  licença e cobertura por versão), nunca do rótulo da fonte/cache:
  seletor, biblioteca, baixadas, comparar e fim do capítulo usam a
  mesma atribuição. BLPT é CC BY-SA 4.0 © Free Bible Ministry —
  não é domínio público (resíduo do reteste de 20/12/2026).
