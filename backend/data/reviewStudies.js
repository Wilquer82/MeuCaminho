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
  ,
  {
    id: 'isaias-40-31',
    title: 'Os que esperam no Senhor renovam as forças',
    theme: 'Renovação',
    reference: 'Isaías 40:31',
    minutes: 8,
    xpReward: REVIEW_XP,
    passage: {
      bibleApiQuery: 'isaiah 40:31',
      midvash: { book: 'isaiah', chapter: 40, from: 31, to: 31 }
    },
    summary:
      'Para um povo cansado no exílio, Isaías anuncia que esperar no Senhor não é passividade: é a fonte de forças renovadas.',
    context: [
      'Isaías 40 abre a parte do livro dirigida aos exilados na Babilônia, gente que se perguntava se Deus os tinha esquecido (Isaías 40:27).',
      'O capítulo contrasta a fragilidade humana — "toda a carne é erva" — com o Deus que não se cansa nem se fatiga (v. 28).',
      'A imagem da águia não promete voo sem esforço: promete fôlego novo para continuar caminhando sem desfalecer.'
    ],
    lexicon: [
      {
        term: 'קָוָה',
        transliteration: 'qavah',
        language: 'Hebraico',
        meaning: 'esperar, aguardar com expectativa',
        note: '"Os que esperam" é qavah: esperar como quem estica uma corda em tensão — expectativa ativa, não resignação.'
      },
      {
        term: 'כֹּחַ',
        transliteration: 'koach',
        language: 'Hebraico',
        meaning: 'força, vigor',
        note: '"Renovarão as forças": koach é o vigor para o caminho de cada dia, não só para grandes feitos.'
      },
      {
        term: 'נֶשֶׁר',
        transliteration: 'nesher',
        language: 'Hebraico',
        meaning: 'águia',
        note: 'A águia sobe aproveitando as correntes de ar: a imagem é de força recebida, não fabricada.'
      }
    ],
    reflections: [
      'Esperar em Deus, aqui, é tensão expectante. Em que área você tem confundido espera com desistência?',
      'O texto promete andar sem se fatigar, não só voar. O que seria "força renovada" na sua rotina comum desta semana?',
      'Quem são os "jovens" cansados ao seu redor que precisam ouvir que Deus não se cansa deles?'
    ]
  },
  {
    id: 'mateus-5-3-10',
    title: 'Bem-aventurados os pobres de espírito',
    theme: 'Reino de Deus',
    reference: 'Mateus 5:3–10',
    minutes: 10,
    xpReward: REVIEW_XP,
    passage: {
      bibleApiQuery: 'matthew 5:3-10',
      midvash: { book: 'matthew', chapter: 5, from: 3, to: 10 }
    },
    summary:
      'Jesus abre o Sermão do Monte invertendo a lógica do mundo: felizes são os pobres de espírito, os que choram, os mansos e os perseguidos por causa da justiça.',
    context: [
      'O Sermão do Monte (Mateus 5–7) é o ensino de Jesus sobre a vida no Reino. Ele começa não com ordens, mas com bênçãos.',
      '"Pobres de espírito" são os que reconhecem que não têm nada para apresentar a Deus — a porta de entrada do Reino é a dependência.',
      'Cada bem-aventurança liga uma condição presente a uma promessa futura: o Reino já chegou, mas ainda não em plenitude.'
    ],
    lexicon: [
      {
        term: 'μακάριος',
        transliteration: 'makarios',
        language: 'Grego',
        meaning: 'bem-aventurado, feliz de verdade',
        note: 'Makarios não é euforia: é a felicidade profunda de quem está no lugar certo diante de Deus, mesmo chorando.'
      },
      {
        term: 'πτωχός',
        transliteration: 'ptōchos',
        language: 'Grego',
        meaning: 'pobre, mendigo, dependente',
        note: 'Ptōchos é o pobre que só pode pedir. "Pobres de espírito" chegam a Deus de mãos vazias — e recebem o Reino.'
      },
      {
        term: 'πραΰς',
        transliteration: 'praus',
        language: 'Grego',
        meaning: 'manso, gentil com força sob controle',
        note: 'Praus descrevia um cavalo domado: força que não se impõe. Os mansos herdam a terra, não os violentos.'
      }
    ],
    reflections: [
      'Qual bem-aventurança mais confronta o seu jeito de medir sucesso?',
      'O que muda quando a felicidade é definida por Jesus, e não pelas circunstâncias?',
      'Ser "pacificador" custa algo. Onde você pode praticar isso nesta semana?'
    ]
  },
  {
    id: 'filipenses-4-6-7',
    title: 'Não andeis ansiosos por coisa alguma',
    theme: 'Paz',
    reference: 'Filipenses 4:6–7',
    minutes: 8,
    xpReward: REVIEW_XP,
    passage: {
      bibleApiQuery: 'philippians 4:6-7',
      midvash: { book: 'philippians', chapter: 4, from: 6, to: 7 }
    },
    summary:
      'Preso e sem saber o desfecho, Paulo ensina o antídoto da ansiedade: oração com gratidão, e a paz de Deus guardando coração e mente.',
    context: [
      'Paulo escreveu Filipenses da prisão (Filipenses 1:13). O ensino sobre ansiedade não vem de quem tinha a vida resolvida.',
      'A receita não é "não sinta nada": é levar tudo a Deus em oração, súplica e ação de graças — gratidão antes da resposta.',
      'A paz prometida "excede todo o entendimento" e funciona como sentinela: guarda coração e pensamentos em Cristo.'
    ],
    lexicon: [
      {
        term: 'μεριμνάω',
        transliteration: 'merimnaō',
        language: 'Grego',
        meaning: 'estar ansioso, preocupado',
        note: 'Merimnaō é a mente dividida em pedaços pelas preocupações. Paulo troca a divisão pela entrega em oração.'
      },
      {
        term: 'εἰρήνη',
        transliteration: 'eirēnē',
        language: 'Grego',
        meaning: 'paz, inteireza',
        note: 'Eirēnē carrega o sentido de shalom: não só calma, mas a vida inteira guardada por Deus.'
      },
      {
        term: 'φρουρέω',
        transliteration: 'phroureō',
        language: 'Grego',
        meaning: 'guardar como sentinela',
        note: '"Guardará os vossos corações" usa linguagem militar: a paz de Deus monta guarda sobre a mente ansiosa.'
      }
    ],
    reflections: [
      'Qual preocupação você tem carregado sozinho em vez de apresentar a Deus?',
      'Como praticar gratidão antes da resposta muda o jeito de orar?',
      'A paz guarda "coração e mente". Qual dos dois tem sido mais atacado em você?'
    ]
  },
  {
    id: 'hebreus-11-1',
    title: 'A fé é o firme fundamento',
    theme: 'Fé',
    reference: 'Hebreus 11:1',
    minutes: 8,
    xpReward: REVIEW_XP,
    passage: {
      bibleApiQuery: 'hebrews 11:1',
      midvash: { book: 'hebrews', chapter: 11, from: 1, to: 1 }
    },
    summary:
      'O capítulo dos heróis da fé começa definindo fé: certeza do que se espera e convicção do que não se vê — confiança ancorada no caráter de Deus.',
    context: [
      'Hebreus foi escrito para cristãos cansados e tentados a desistir. O capítulo 11 responde com uma galeria de quem perseverou.',
      'A definição não é "acreditar sem evidência": é tratar as promessas de Deus como realidade presente, antes de vê-las.',
      'Cada exemplo seguinte (Abel, Noé, Abraão, Moisés) mostra fé agindo: obedecer, sair, esperar, atravessar.'
    ],
    lexicon: [
      {
        term: 'πίστις',
        transliteration: 'pistis',
        language: 'Grego',
        meaning: 'fé, confiança',
        note: 'Pistis é confiança apoiada numa pessoa fiel — a fé bíblica tem objeto: Deus e a sua palavra.'
      },
      {
        term: 'ὑπόστασις',
        transliteration: 'hypostasis',
        language: 'Grego',
        meaning: 'fundamento, substância, garantia',
        note: '"Firme fundamento" é hypostasis: aquilo que está por baixo sustentando — a fé dá substância ao que se espera.'
      },
      {
        term: 'ἔλεγχος',
        transliteration: 'elenchos',
        language: 'Grego',
        meaning: 'prova, convicção',
        note: '"Prova das coisas que não se veem": elenchos é a convicção que funciona como evidência para quem crê.'
      }
    ],
    reflections: [
      'Em que promessa de Deus você precisa se apoiar hoje, antes de ver o resultado?',
      'Qual personagem de Hebreus 11 mais se parece com o seu momento atual?',
      'Fé que age: qual é o próximo passo concreto de obediência para você?'
    ]
  }

];

function findStudy(id) {
  return reviewStudies.find((study) => study.id === id) || null;
}

module.exports = { REVIEW_XP, reviewStudies, findStudy };
