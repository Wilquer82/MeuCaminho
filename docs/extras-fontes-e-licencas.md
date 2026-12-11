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
- **Referências cruzadas OpenBible.info (CC BY 4.0)**: dataset grande
  (~340 mil relações); as passagens relacionadas dos estudos de palavra são
  curadoria autoral enxuta. Fica como evolução futura com atribuição.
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
