// Catálogo do Review (estudo aprofundado dentro do Conteúdo Adicional).
//
// Conteúdo autoral, escrito com as próprias palavras: resumos, contexto
// histórico e perguntas de reflexão. O texto bíblico em si NÃO fica aqui —
// ele é buscado ao vivo pela rota (bible-api.com, tradução ARC 1911, domínio
// público; fallback Midvash/ONBV) e renderizado no app, sem link externo
// como conteúdo principal. Os termos de léxico usam as formas originais
// (hebraico/grego) com transliteração e significado — vocabulário padrão de
// estudo bíblico, não texto copiado de tradução moderna protegida.

const REVIEW_XP = 30;

const reviewStudies = [
  {
    id: 'salmo-23',
    title: 'O Senhor é o meu pastor',
    theme: 'Confiança',
    reference: 'Salmo 23:1–6',
    minutes: 8,
    xpReward: REVIEW_XP,
    passage: {
      // Consulta para a bible-api.com (livro em inglês + capítulo/versos).
      bibleApiQuery: 'psalms 23',
      // Fallback Midvash: mesmo capítulo, filtrado para os versos abaixo.
      midvash: { book: 'psalms', chapter: 23, from: 1, to: 6 }
    },
    summary:
      'Um salmo de confiança: Davi descreve Deus como pastor que guia, alimenta e protege, e termina com a certeza de morar na casa do Senhor.',
    context: [
      'Davi conhecia o ofício de pastor por dentro: antes de ser rei, ele cuidava das ovelhas do pai (1 Samuel 16:11). A imagem não é decorativa — é a experiência de quem viveu no campo.',
      'No mundo antigo, "pastor" também era título de reis e de deuses. O salmo afirma que é o próprio Senhor quem pastoreia o seu povo, não um rei humano.',
      'O "vale da sombra da morte" (v. 4) evoca os desfiladeiros escuros entre pastos, onde o rebanho ficava exposto a predadores — e onde o cajado do pastor fazia diferença.',
      'A mesa preparada diante dos inimigos (v. 5) usa a imagem da hospitalidade: o anfitrião protege o hóspede enquanto ele come, mesmo com adversários por perto.'
    ],
    lexicon: [
      {
        term: 'רֹעִי',
        transliteration: "ro'i",
        language: 'Hebraico',
        meaning: 'meu pastor',
        note: 'De ra\'ah, "apascentar, guiar". O salmo abre com uma afirmação pessoal: não "um pastor", mas "o meu pastor".'
      },
      {
        term: 'נֶפֶשׁ',
        transliteration: 'nefesh',
        language: 'Hebraico',
        meaning: 'alma, vida, garganta',
        note: '"Refrigera a minha alma" (v. 3): nefesh é a vida inteira, não só uma parte "espiritual" da pessoa.'
      },
      {
        term: 'שֵׁבֶט',
        transliteration: 'shebet',
        language: 'Hebraico',
        meaning: 'vara, cajado',
        note: 'A vara do pastor servia para guiar, contar e defender o rebanho — por isso "a tua vara e o teu cajado me consolam" (v. 4).'
      }
    ],
    reflections: [
      'Em que área da sua vida você tem tentado "pastorar a si mesmo" em vez de confiar no cuidado de Deus?',
      'O salmo fala de pastos verdes e de vales escuros. Qual dos dois descreve melhor a sua semana — e o que muda saber que o Pastor está nos dois?',
      '"Nada me faltará" é uma afirmação de confiança, não uma promessa de que nunca haverá dificuldade. O que essa diferença muda na sua oração?'
    ]
  },
  {
    id: 'joao-3-16',
    title: 'Deus amou o mundo',
    theme: 'Evangelho',
    reference: 'João 3:16',
    minutes: 8,
    xpReward: REVIEW_XP,
    passage: {
      bibleApiQuery: 'john 3:16',
      midvash: { book: 'john', chapter: 3, from: 16, to: 16 }
    },
    summary:
      'No centro do Evangelho de João, Jesus resume a missão dele numa frase: o amor de Deus que entrega o Filho para que quem crê tenha a vida eterna.',
    context: [
      'A frase foi dita a Nicodemos, fariseu e membro do Sinédrio, que procurou Jesus à noite (João 3:1-2). O diálogo começa com "nascer de novo" e chega a este resumo.',
      '"Mundo" aqui não é o planeta: é a humanidade afastada de Deus. O versículo afirma que o amor de Deus alcança justamente quem está longe.',
      'João escreveu o Evangelho décadas depois dos fatos, para uma comunidade que já enfrentava perseguição. O "para que todo aquele que nele crê" era uma porta aberta também para os de fora de Israel.'
    ],
    lexicon: [
      {
        term: 'ἀγαπάω',
        transliteration: 'agapaō',
        language: 'Grego',
        meaning: 'amar com entrega',
        note: '"Amou" é agapaō: um amor de decisão e entrega, não só de sentimento. No versículo, o amor se prova no verbo seguinte: "deu".'
      },
      {
        term: 'μονογενής',
        transliteration: 'monogenēs',
        language: 'Grego',
        meaning: 'único, unigênito',
        note: 'Formado de monos (único) + genos (espécie, origem). O Filho é único na sua relação com o Pai — por isso a entrega tem peso máximo.'
      },
      {
        term: 'κόσμος',
        transliteration: 'kosmos',
        language: 'Grego',
        meaning: 'mundo, humanidade',
        note: 'Kosmos é o mundo organizado — aqui, a humanidade em rebelião. O amor de Deus não espera o mundo melhorar para amá-lo.'
      }
    ],
    reflections: [
      '"De tal maneira" fala da medida do amor. O que essa medida diz sobre como Deus vê você hoje?',
      'Crer, no Evangelho de João, é confiar e permanecer — não só concordar com uma ideia. O que muda na sua rotina quando crer é um verbo de confiança?',
      'Se Deus amou "o mundo", quem está fora do alcance desse amor? O que isso muda no jeito de olhar para quem pensa diferente de você?'
    ]
  },
  {
    id: 'genesis-1-1-5',
    title: 'No princípio, Deus criou',
    theme: 'Criação',
    reference: 'Gênesis 1:1–5',
    minutes: 10,
    xpReward: REVIEW_XP,
    passage: {
      bibleApiQuery: 'genesis 1:1-5',
      midvash: { book: 'genesis', chapter: 1, from: 1, to: 5 }
    },
    summary:
      'A Bíblia abre com uma afirmação simples e enorme: antes de tudo existir, Deus já era — e é ele quem dá forma, nome e ritmo ao mundo.',
    context: [
      'Os povos vizinhos de Israel contavam a criação como o resultado de guerras entre deuses. Gênesis 1 conta outra história: um só Deus cria falando, e o que ele faz é bom.',
      'O texto marca o tempo em dias com "tarde e manhã", mas o foco não é um relógio: é mostrar um Deus que ordena o caos e separa luz de trevas.',
      'A luz aparece no primeiro dia, antes do sol (quarto dia). Para o leitor antigo, isso dizia que a luz pertence a Deus, não aos astros que outros povos adoravam.'
    ],
    lexicon: [
      {
        term: 'בְּרֵאשִׁית',
        transliteration: 'bereshit',
        language: 'Hebraico',
        meaning: 'no princípio',
        note: 'A primeira palavra da Bíblia. O livro de Gênesis recebe o nome dela: Bereshit, "No princípio".'
      },
      {
        term: 'בָּרָא',
        transliteration: 'bara',
        language: 'Hebraico',
        meaning: 'criar',
        note: 'Na Bíblia, bara só tem Deus como sujeito. É um criar que só ele faz: do nada, pela palavra.'
      },
      {
        term: 'רוּחַ',
        transliteration: 'ruach',
        language: 'Hebraico',
        meaning: 'vento, fôlego, espírito',
        note: '"O Espírito de Deus se movia sobre as águas" (v. 2): ruach é vento e fôlego ao mesmo tempo — a presença ativa de Deus sobre o que ainda não tem forma.'
      }
    ],
    reflections: [
      'Se o mundo é criação de um Deus bom, o que muda no jeito de olhar para o trabalho, o corpo e a natureza?',
      'Deus cria "falando". O que as suas palavras têm criado nos últimos dias — ordem ou confusão?',
      'A luz vem antes de qualquer explicação. Há alguma área da sua vida em que você precisa primeiro confiar na luz, antes de entender tudo?'
    ]
  },
  {
    id: 'romanos-8-28',
    title: 'Todas as coisas cooperam para o bem',
    theme: 'Esperança',
    reference: 'Romanos 8:28',
    minutes: 8,
    xpReward: REVIEW_XP,
    passage: {
      bibleApiQuery: 'romans 8:28',
      midvash: { book: 'romans', chapter: 8, from: 28, to: 28 }
    },
    summary:
      'No capítulo mais esperançoso da carta aos Romanos, Paulo afirma que Deus faz todas as coisas cooperarem para o bem daqueles que o amam.',
    context: [
      'Paulo escreveu aos cristãos de Roma, uma comunidade mista de judeus e gentios vivendo sob o Império — gente que conhecia perseguição e instabilidade.',
      'O versículo vem logo depois de uma passagem sobre sofrimento e gemidos (Romanos 8:18-27). A promessa não é "nada de ruim vai acontecer", mas "nada é desperdiçado por Deus".',
      '"Os que amam a Deus" e "os chamados segundo o seu propósito" descrevem a mesma gente por dois ângulos: o amor que responde e o propósito que chama primeiro.'
    ],
    lexicon: [
      {
        term: 'συνεργέω',
        transliteration: 'synergei',
        language: 'Grego',
        meaning: 'cooperam, trabalham juntas',
        note: 'O verbo é synergei: as coisas "trabalham juntas". Deus não diz que cada coisa isolada é boa, mas que ele as faz cooperar para o bem.'
      },
      {
        term: 'ἀγαθός',
        transliteration: 'agathos',
        language: 'Grego',
        meaning: 'bom, benéfico',
        note: '"Para o bem" é agathos: o bem que edifica e faz florescer, não o conforto imediato.'
      },
      {
        term: 'πρόθεσις',
        transliteration: 'prothesis',
        language: 'Grego',
        meaning: 'propósito, plano',
        note: 'Prothesis é o propósito posto diante, de antemão. O versículo ancora a esperança num plano de Deus que vem antes das circunstâncias.'
      }
    ],
    reflections: [
      'Qual situação da sua vida hoje parece "não cooperar"? O que muda olhar para ela como parte de um trabalho conjunto de Deus, e não como um acidente?',
      'Paulo não promete que tudo é bom, mas que tudo coopera para o bem. Qual é a diferença prática entre essas duas frases?',
      'Se o propósito de Deus vem antes das circunstâncias, o que você pode entregar a ele hoje em vez de tentar controlar?'
    ]
  }
];

function findStudy(id) {
  return reviewStudies.find((study) => study.id === id) || null;
}

module.exports = { REVIEW_XP, reviewStudies, findStudy };
