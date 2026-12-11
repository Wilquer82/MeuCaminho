// Catálogo de estudos de palavra original (Extras > Lexicon aprofundado).
//
// Conteúdo autoral em português (significado resumido, nota e quiz escritos
// com as próprias palavras). A definição clássica de Strong's é buscada ao
// vivo pela rota (Open Scriptures, CC-BY-SA; texto original de James Strong,
// 1890/1894, domínio público) e o versículo de exemplo vem da bible-api.com
// (ARC 1911, domínio público) — tudo renderizado dentro do app, sem link
// externo para o usuário. Números de Strong são o vocabulário padrão de
// estudo bíblico.
const WORD_STUDY_XP = 15;

const wordStudies = [
  { id: 'chesed', strong: 'H2617', term: 'חֶסֶד', transliteration: 'chesed', language: 'Hebraico',
    meaning: 'amor leal, misericórdia fiel à aliança',
    note: 'Chesed é o amor que não desiste: bondade com compromisso. É a palavra que descreve Deus mantendo a sua aliança geração após geração.',
    example: { reference: 'Salmo 136:1', bibleApiQuery: 'psalms 136:1' },
    related: ['Êxodo 34:6', 'Lamentações 3:22', 'Miquéias 6:8'],
    quiz: { question: 'O que chesed expressa melhor?', options: ['Um sentimento passageiro', 'Amor leal que mantém a aliança', 'Uma regra cerimonial'], correctIndex: 1 } },
  { id: 'shalom', strong: 'H7965', term: 'שָׁלוֹם', transliteration: 'shalom', language: 'Hebraico',
    meaning: 'paz, integridade, bem-estar completo',
    note: 'Shalom é mais que ausência de conflito: é tudo no seu lugar, pessoas e relações restauradas.',
    example: { reference: 'Números 6:26', bibleApiQuery: 'numbers 6:26' },
    related: ['Salmo 29:11', 'Isaías 9:6', 'João 14:27'],
    quiz: { question: 'Shalom significa apenas “sem guerra”?', options: ['Sim, só isso', 'Não: é integridade e bem-estar completo', 'É um nome de cidade'], correctIndex: 1 } },
  { id: 'ruach', strong: 'H7307', term: 'רוּחַ', transliteration: 'ruach', language: 'Hebraico',
    meaning: 'vento, fôlego, espírito',
    note: 'A mesma palavra para vento e Espírito: a presença ativa de Deus que dá vida, como o fôlego no corpo.',
    example: { reference: 'Gênesis 1:2', bibleApiQuery: 'genesis 1:2' },
    related: ['Ezequiel 37:9', 'Salmo 104:30', 'Joel 2:28'],
    quiz: { question: 'Quais sentidos ruach carrega?', options: ['Vento, fôlego e espírito', 'Pedra e montanha', 'Lei e tribunal'], correctIndex: 0 } },
  { id: 'bara', strong: 'H1254', term: 'בָּרָא', transliteration: 'bara', language: 'Hebraico',
    meaning: 'criar (só Deus é sujeito)',
    note: 'Na Bíblia, bara só tem Deus como sujeito: é o criar que só ele faz, pela palavra.',
    example: { reference: 'Gênesis 1:1', bibleApiQuery: 'genesis 1:1' },
    related: ['Salmo 51:10', 'Isaías 40:28', 'Isaías 65:17'],
    quiz: { question: 'Quem é o sujeito de bara na Bíblia?', options: ['Qualquer artesão', 'Só Deus', 'Os anjos'], correctIndex: 1 } },
  { id: 'nefesh', strong: 'H5315', term: 'נֶפֶשׁ', transliteration: 'nefesh', language: 'Hebraico',
    meaning: 'alma, vida, pessoa inteira',
    note: 'Nefesh é a vida inteira da pessoa, não uma parte separada do corpo. “Refrigera a minha alma” é restaura a minha vida.',
    example: { reference: 'Salmo 23:3', bibleApiQuery: 'psalms 23:3' },
    related: ['Gênesis 2:7', 'Deuteronômio 6:5', 'Salmo 42:1'],
    quiz: { question: 'Nefesh aponta para quê?', options: ['Só para uma parte espiritual', 'Para a vida/pessoa inteira', 'Para um cargo religioso'], correctIndex: 1 } },
  { id: 'emunah', strong: 'H530', term: 'אֱמוּנָה', transliteration: 'emunah', language: 'Hebraico',
    meaning: 'fidelidade, firmeza, fé que permanece',
    note: 'Emunah vem de uma raiz de firmeza: fé como constância, não como impulso. É a palavra de Habacuque 2:4.',
    example: { reference: 'Habacuque 2:4', bibleApiQuery: 'habakkuk 2:4' },
    related: ['Lamentações 3:23', 'Salmo 33:4', 'Romanos 1:17'],
    quiz: { question: 'A raiz de emunah fala de quê?', options: ['Firmeza e constância', 'Velocidade', 'Riqueza'], correctIndex: 0 } },
  { id: 'torah', strong: 'H8451', term: 'תּוֹרָה', transliteration: 'torah', language: 'Hebraico',
    meaning: 'instrução, ensino, lei',
    note: 'Torah é primeiro instrução de um pai que ensina o caminho, antes de ser código de regras.',
    example: { reference: 'Salmo 19:7', bibleApiQuery: 'psalms 19:7' },
    related: ['Josué 1:8', 'Salmo 1:2', 'Provérbios 3:1'],
    quiz: { question: 'O sentido de base de torah é…', options: ['Punição', 'Instrução/ensino', 'Imposto'], correctIndex: 1 } },
  { id: 'berith', strong: 'H1285', term: 'בְּרִית', transliteration: 'berith', language: 'Hebraico',
    meaning: 'aliança, pacto',
    note: 'Berith é o pacto que estrutura a história bíblica: Deus se compromete com o seu povo e o chama a responder.',
    example: { reference: 'Gênesis 15:18', bibleApiQuery: 'genesis 15:18' },
    related: ['Êxodo 24:8', 'Jeremias 31:31', 'Lucas 22:20'],
    quiz: { question: 'Berith é…', options: ['Um templo', 'Uma aliança/pacto', 'Um instrumento'], correctIndex: 1 } },
  { id: 'qadosh', strong: 'H6918', term: 'קָדוֹשׁ', transliteration: 'qadosh', language: 'Hebraico',
    meaning: 'santo, separado para Deus',
    note: 'Qadosh é o que é separado e pertence a Deus — a santidade dele é o padrão e a fonte da nossa.',
    example: { reference: 'Isaías 6:3', bibleApiQuery: 'isaiah 6:3' },
    related: ['Levítico 19:2', 'Salmo 99:9', '1 Pedro 1:16'],
    quiz: { question: 'Qadosh descreve o que é…', options: ['Comum', 'Separado para Deus', 'Escondido'], correctIndex: 1 } },
  { id: 'agape', strong: 'G26', term: 'ἀγάπη', transliteration: 'agapē', language: 'Grego',
    meaning: 'amor que se entrega',
    note: 'Agape é o amor de decisão e entrega que o Novo Testamento usa para o amor de Deus e o amor ao próximo.',
    example: { reference: '1 Coríntios 13:13', bibleApiQuery: '1 corinthians 13:13' },
    related: ['João 13:35', 'Romanos 5:8', '1 João 4:8'],
    quiz: { question: 'Agape é melhor descrito como…', options: ['Amor que se entrega', 'Apenas simpatia', 'Um contrato'], correctIndex: 0 } },
  { id: 'logos', strong: 'G3056', term: 'λόγος', transliteration: 'logos', language: 'Grego',
    meaning: 'palavra, razão, revelação',
    note: 'João chama Jesus de Logos: a Palavra eterna de Deus que se fez carne e revela o Pai.',
    example: { reference: 'João 1:1', bibleApiQuery: 'john 1:1' },
    related: ['João 1:14', 'Hebreus 4:12', 'Apocalipse 19:13'],
    quiz: { question: 'Em João 1, Logos é…', options: ['Um livro', 'A Palavra eterna de Deus', 'Um templo'], correctIndex: 1 } },
  { id: 'metanoia', strong: 'G3341', term: 'μετάνοια', transliteration: 'metanoia', language: 'Grego',
    meaning: 'arrependimento, mudança de mente e direção',
    note: 'Metanoia não é só sentir remorso: é mudar de mente e de rumo, voltando para Deus.',
    example: { reference: 'Mateus 3:8', bibleApiQuery: 'matthew 3:8' },
    related: ['Atos 3:19', 'Lucas 15:7', '2 Coríntios 7:10'],
    quiz: { question: 'Metanoia envolve…', options: ['Só remorso', 'Mudança de mente e direção', 'Um ritual vazio'], correctIndex: 1 } },
  { id: 'ekklesia', strong: 'G1577', term: 'ἐκκλησία', transliteration: 'ekklēsia', language: 'Grego',
    meaning: 'assembleia, comunidade chamada, igreja',
    note: 'Ekklesia é a comunidade chamada para fora e reunida: igreja é gente, não prédio.',
    example: { reference: 'Mateus 16:18', bibleApiQuery: 'matthew 16:18' },
    related: ['Atos 2:47', 'Efésios 1:22', 'Colossenses 1:18'],
    quiz: { question: 'Ekklesia aponta primeiro para…', options: ['Um prédio', 'A comunidade chamada', 'Um cargo'], correctIndex: 1 } },
  { id: 'pistis', strong: 'G4102', term: 'πίστις', transliteration: 'pistis', language: 'Grego',
    meaning: 'fé, confiança, fidelidade',
    note: 'Pistis é confiança que se apoia em alguém — e também fidelidade de quem é confiável.',
    example: { reference: 'Hebreus 11:1', bibleApiQuery: 'hebrews 11:1' },
    related: ['Romanos 10:17', 'Gálatas 2:20', 'Efésios 2:8'],
    quiz: { question: 'Pistis é…', options: ['Fé/confiança', 'Uma moeda', 'Uma festa'], correctIndex: 0 } },
  { id: 'charis', strong: 'G5485', term: 'χάρις', transliteration: 'charis', language: 'Grego',
    meaning: 'graça, favor imerecido',
    note: 'Charis é o favor que não se compra: Deus dá porque é generoso, não porque merecemos.',
    example: { reference: 'Efésios 2:8', bibleApiQuery: 'ephesians 2:8' },
    related: ['João 1:17', 'Romanos 3:24', '2 Coríntios 12:9'],
    quiz: { question: 'Charis é…', options: ['Salário devido', 'Favor imerecido', 'Um imposto'], correctIndex: 1 } },
  { id: 'koinonia', strong: 'G2842', term: 'κοινωνία', transliteration: 'koinōnia', language: 'Grego',
    meaning: 'comunhão, participação, partilha',
    note: 'Koinonia é vida partilhada: participar juntos de Cristo e uns dos outros, inclusive nas necessidades.',
    example: { reference: 'Atos 2:42', bibleApiQuery: 'acts 2:42' },
    related: ['1 Coríntios 10:16', 'Filipenses 1:5', '1 João 1:3'],
    quiz: { question: 'Koinonia descreve…', options: ['Vida partilhada', 'Isolamento', 'Competição'], correctIndex: 0 } },
  { id: 'parakletos', strong: 'G3875', term: 'παράκλητος', transliteration: 'paraklētos', language: 'Grego',
    meaning: 'consolador, advogado, quem vem ao lado',
    note: 'Jesus chama o Espírito de Parakletos: aquele que vem para o lado, consola, ensina e defende.',
    example: { reference: 'João 14:26', bibleApiQuery: 'john 14:26' },
    related: ['João 14:16', 'João 16:7', '1 João 2:1'],
    quiz: { question: 'Parakletos é quem…', options: ['Acusa de longe', 'Vem ao lado para consolar e ajudar', 'Guarda um tesouro'], correctIndex: 1 } },
  { id: 'euangelion', strong: 'G2098', term: 'εὐαγγέλιον', transliteration: 'euangelion', language: 'Grego',
    meaning: 'boa notícia, evangelho',
    note: 'Euangelion era o anúncio de uma vitória ou de um novo rei: a boa notícia de Jesus e do Reino.',
    example: { reference: 'Marcos 1:1', bibleApiQuery: 'mark 1:1' },
    related: ['Romanos 1:16', '1 Coríntios 15:1', 'Atos 20:24'],
    quiz: { question: 'Euangelion significa…', options: ['Boa notícia', 'Lei antiga', 'Um lamento'], correctIndex: 0 } }
];

function findWordStudy(id) {
  return wordStudies.find((word) => word.id === id) || null;
}

function searchWordStudies(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return wordStudies;
  return wordStudies.filter((word) =>
    [word.id, word.strong, word.term, word.transliteration, word.meaning, word.language]
      .join(' ').toLowerCase().includes(q));
}

module.exports = { WORD_STUDY_XP, wordStudies, findWordStudy, searchWordStudies };
