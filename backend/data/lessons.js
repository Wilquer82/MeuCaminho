// Catálogo de lições do MeuCaminho — fonte única usada pelo seed
// (ambiente novo) e pelo upsert seguro em produção
// (backend/scripts/upsert-lessons.js), que NÃO apaga usuários/progresso.

const lessonData = [
  {
    title: 'A criação e a ordem de Deus',
    reference: 'Gênesis 1:1-2:3',
    text: 'No princípio, Deus criou os céus e a terra. E a terra era sem forma e vazia; e a escuridão cobria a face do abismo. E o Espírito de Deus se movia sobre as águas. Então disse Deus: "Haja luz".',
    hebrewTip: {
      word: 'ברא',
      transliteration: 'bara',
      pronunciation: 'ba-ra',
      meaning: 'criar, produzir algo novo',
      root: 'ברא',
      grammar: 'verbo qal perfeito',
      occurrences: 'Gênesis 1:1',
      crossReferences: ['Isaías 43:7', 'Salmo 33:6'],
      culturalContext: 'A criação é apresentada como ato soberano de Deus, sem necessidade de matéria pré-existente.',
      source: 'BDB'
    },
    greekTip: {
      word: 'κτίσις',
      transliteration: 'ktisis',
      pronunciation: 'kti-sis',
      meaning: 'criação',
      root: 'κτίζω',
      grammar: 'substantivo feminino',
      occurrences: 'Romanos 1:20',
      crossReferences: ['Colossenses 1:16'],
      culturalContext: 'No pensamento grego, havia a ideia de criação contínua, mas o conceito bíblico é de criação ex nihilo.',
      source: 'BDAG'
    },
    category: 'pentateuco',
    unit: 1,
    order: 1,
    xpReward: 20,
    isFree: true
  },
  {
    title: 'A fidelidade de Abraão',
    reference: 'Gênesis 12:1-9',
    text: 'Partiu, pois, Abrão, como o Senhor lhe dissera; e Ló foi com ele. Abrão tinha setenta e cinco anos quando saiu de Harã.',
    hebrewTip: {
      word: 'אמן',
      transliteration: 'aman',
      pronunciation: 'a-man',
      meaning: 'confirmar, sustentar, confiar',
      root: 'אמן',
      grammar: 'verbo raiz',
      occurrences: 'Gênesis 15:6',
      crossReferences: ['Romanos 4:3', 'Hebreus 11:8'],
      culturalContext: 'A fé de Abraão é um modelo de confiança em uma promessa que ainda não se cumpria.',
      source: 'BDB'
    },
    greekTip: {
      word: 'πίστις',
      transliteration: 'pistis',
      pronunciation: 'pis-tis',
      meaning: 'fé, confiança',
      root: 'πιστεύω',
      grammar: 'substantivo feminino',
      occurrences: 'Hebreus 11:1',
      crossReferences: ['Romanos 1:17'],
      culturalContext: 'A fé no NT é uma resposta pessoal à revelação de Deus.',
      source: 'BDAG'
    },
    category: 'pentateuco',
    unit: 1,
    order: 2,
    xpReward: 20,
    isFree: true
  },
  {
    title: 'O coração de Davi',
    reference: 'Salmo 23:1-6',
    text: 'O Senhor é o meu pastor; nada me faltará. Deitar-me faz em verdes pastos, guia-me mansamente a águas tranquilas.',
    hebrewTip: {
      word: 'רחם',
      transliteration: 'racham',
      pronunciation: 'ra-kham',
      meaning: 'compaixão, misericórdia',
      root: 'רחם',
      grammar: 'verbo raiz',
      occurrences: 'Salmo 23:6',
      crossReferences: ['Deuteronômio 4:31', 'Lamentações 3:22'],
      culturalContext: 'O salmo destaca a provisão e cuidado íntimo de Deus.',
      source: 'BDB'
    },
    greekTip: {
      word: 'ἔλεος',
      transliteration: 'eleos',
      pronunciation: 'e-le-os',
      meaning: 'misericórdia, compaixão',
      root: 'ἐλεέω',
      grammar: 'substantivo neutro',
      occurrences: 'Lucas 1:50',
      crossReferences: ['Tiago 2:13'],
      culturalContext: 'No NT, a misericórdia de Deus é manifestada em Cristo.',
      source: 'BDAG'
    },
    category: 'poeticos',
    unit: 1,
    order: 1,
    xpReward: 20,
    isFree: true
  },
  {
    title: 'O chamado de Jesus',
    reference: 'Mateus 4:18-22',
    text: 'Andando ao longo do mar da Galileia, viu dois irmãos, Simão e André, os quais lançavam a rede no mar; eram pescadores.',
    hebrewTip: {
      word: 'שָׁלַח',
      transliteration: 'shalach',
      pronunciation: 'sha-lach',
      meaning: 'enviar, mandar',
      root: 'שלח',
      grammar: 'verbo qal perfeito',
      occurrences: 'Exodo 4:13',
      crossReferences: ['Isaías 6:8'],
      culturalContext: 'O chamado de Jesus é uma missão de discipulado e confiança.',
      source: 'BDB'
    },
    greekTip: {
      word: 'καλέω',
      transliteration: 'kaleo',
      pronunciation: 'ka-le-o',
      meaning: 'chamar',
      root: 'καλέω',
      grammar: 'verbo presente',
      occurrences: 'Mateus 4:21',
      crossReferences: ['João 1:43'],
      culturalContext: 'O chamado no NT envolve convite à comunidade e à missão.',
      source: 'BDAG'
    },
    category: 'evangelhos',
    unit: 1,
    order: 1,
    xpReward: 20,
    isFree: true
  }
];

const extraLessonData = [
  { title: 'O chamado de Gideão', reference: 'Juízes 6:11-16', text: 'Então o anjo do Senhor veio e assentou-se debaixo do carvalho que está em Ofra. E Gideão malhava o trigo no lagar, para o salvar dos midianitas.', category: 'juizes', unit: 1, order: 1, xpReward: 20, isFree: true },
  { title: 'Rute e a lealdade', reference: 'Rute 1:16-17', text: 'Disse, porém, Rute: Não me instes para que te abandone, e deixe de seguir-te; porque aonde quer que tu fores irei eu, e onde quer que pousares, ali pousarei eu.', category: 'juizes', unit: 1, order: 2, xpReward: 20, isFree: true },
  { title: 'A visão de Isaías', reference: 'Isaías 6:1-8', text: 'No ano em que morreu o rei Uzias, eu vi também ao Senhor assentado sobre um alto e sublime trono; e o seu séquito enchia o templo.', category: 'profetas', unit: 1, order: 1, xpReward: 20, isFree: true },
  { title: 'O chamado de Jeremias', reference: 'Jeremias 1:4-10', text: 'Assim veio a mim a palavra do Senhor, dizendo: Antes que te formasse no ventre te conheci, e antes que saísses da madre, te santifiquei.', category: 'profetas', unit: 1, order: 2, xpReward: 20, isFree: true },
  { title: 'Nada nos separará', reference: 'Romanos 8:35-39', text: 'Quem nos separará do amor de Cristo? A tribulação, ou a angústia, ou a perseguição, ou a fome, ou a nudez, ou o perigo, ou a espada?', category: 'cartas', unit: 1, order: 1, xpReward: 20, isFree: true },
  { title: 'O amor é paciente', reference: '1 Coríntios 13:4-7', text: 'O amor é sofredor, é benigno; o amor não é invejoso; o amor não trata com leviandade, não se ensoberbece.', category: 'cartas', unit: 1, order: 2, xpReward: 20, isFree: true },
  { title: 'Um novo céu e uma nova terra', reference: 'Apocalipse 21:1-4', text: 'E vi um novo céu, e uma nova terra. Porque já o primeiro céu e a primeira terra passaram, e o mar já não existe.', category: 'apocalipse', unit: 1, order: 1, xpReward: 20, isFree: true },
  // Trilha de Teologia ampliada (Extras profundidade 2): estudo guiado a
  // partir da passagem, sem apresentar doutrina como fato fechado — a
  // tela de estudo mostra o texto ARC 1911/ONBV e a reflexão é da pessoa.
  { title: 'Teologia: o Verbo se fez carne', reference: 'João 1:1-14', text: 'Quem é Jesus? O prólogo de João apresenta o Verbo eterno que se fez carne e habitou entre nós.', category: 'teologia', unit: 1, order: 1, xpReward: 20, isFree: true },
  { title: 'Teologia: Pai, Filho e Espírito Santo', reference: 'Mateus 28:18-20', text: 'A grande comissão batiza em nome do Pai, do Filho e do Espírito Santo. Como a Bíblia fala de um só Deus em três pessoas?', category: 'teologia', unit: 1, order: 2, xpReward: 20, isFree: true },
  { title: 'Teologia: graça que salva', reference: 'Efésios 2:1-10', text: 'Mortos em ofensas, vivificados com Cristo: salvação pela graça, mediante a fé, para boas obras preparadas por Deus.', category: 'teologia', unit: 1, order: 3, xpReward: 20, isFree: true,
    greekTip: { word: 'χάρις', transliteration: 'charis', pronunciation: 'kha-ris', meaning: 'graça, favor gratuito', root: 'χαίρω', grammar: 'substantivo feminino', occurrences: 'Efésios 2:8', crossReferences: ['Romanos 3:24', 'Tito 2:11'], culturalContext: 'Favor dado sem merecimento: o presente vem antes da resposta.', source: 'Strong G5485' } },
  { title: 'Teologia: o que é a fé', reference: 'Hebreus 11:1-6', text: 'A fé como certeza das coisas que se esperam e prova das que se não veem, na galeria dos que creram antes de ver.', category: 'teologia', unit: 1, order: 4, xpReward: 20, isFree: true,
    greekTip: { word: 'πίστις', transliteration: 'pistis', pronunciation: 'pis-tis', meaning: 'fé, confiança', root: 'πείθω', grammar: 'substantivo feminino', occurrences: 'Hebreus 11:1', crossReferences: ['Romanos 1:17', 'Gálatas 2:20'], culturalContext: 'Confiança que se apoia na palavra de Deus antes do resultado.', source: 'Strong G4102' } },
  { title: 'Teologia: o Espírito Santo em Pentecostes', reference: 'Atos 2:1-4', text: 'Vento, fogo e línguas: o Espírito Santo desce e a igreja nasce falando para todas as nações.', category: 'teologia', unit: 1, order: 5, xpReward: 20, isFree: true,
    greekTip: { word: 'πνεῦμα', transliteration: 'pneuma', pronunciation: 'pneu-ma', meaning: 'vento, fôlego, espírito', root: 'πνέω', grammar: 'substantivo neutro', occurrences: 'Atos 2:4', crossReferences: ['João 3:8', 'Romanos 8:9'], culturalContext: 'Como ruach no hebraico: vento e Espírito na mesma palavra.', source: 'Strong G4151' } },
  { title: 'Teologia: a igreja que persevera', reference: 'Atos 2:42-47', text: 'Ensino, comunhão, partir do pão e orações: o retrato da primeira comunidade cristã.', category: 'teologia', unit: 1, order: 6, xpReward: 20, isFree: true,
    greekTip: { word: 'ἐκκλησία', transliteration: 'ekklesia', pronunciation: 'ek-kle-si-a', meaning: 'assembleia, igreja', root: 'ἐκκαλέω', grammar: 'substantivo feminino', occurrences: 'Atos 2:47', crossReferences: ['Mateus 16:18', '1 Coríntios 12:27'], culturalContext: 'Assembleia chamada para fora: povo reunido, não prédio.', source: 'Strong G1577' } },
  { title: 'Teologia: esperança na dor', reference: 'Romanos 8:18-25', text: 'A criação geme e nós gememos, esperando a redenção: esperança que não se vê, mas se espera com paciência.', category: 'teologia', unit: 1, order: 7, xpReward: 20, isFree: true },
  { title: 'O Senhor é meu pastor', reference: 'Salmo 23:1-6', text: 'O Senhor é o meu pastor; nada me faltará. Deitar-me faz em verdes pastos, guia-me mansamente a águas tranquilas.', category: 'poeticos', unit: 1, order: 2, xpReward: 20, isFree: true },
  { title: 'A promessa a Abraão', reference: 'Gênesis 15:1-6', text: 'Depois destas coisas veio a palavra do Senhor a Abrão em visão, dizendo: Não temas, Abrão, eu sou o teu escudo, o teu galardão será muito grande.', category: 'pentateuco', unit: 1, order: 3, xpReward: 20, isFree: true },
  { title: 'O Sermão do Monte', reference: 'Mateus 5:1-12', text: 'E Jesus, vendo a multidão, subiu a um monte, e, assentando-se, aproximaram-se dele os seus discípulos; e, abrindo a sua boca, os ensinava.', category: 'evangelhos', unit: 1, order: 2, xpReward: 20, isFree: true },
  { title: 'A vitória do Cordeiro', reference: 'Apocalipse 22:1-5', text: 'E mostrou-me o rio puro da água da vida, claro como cristal, que procedia do trono de Deus e do Cordeiro.', category: 'apocalipse', unit: 1, order: 2, xpReward: 20, isFree: true }
];

const lessons = [...lessonData, ...extraLessonData];

function countLessonsByCategory(catalog = lessons) {
  return catalog.reduce((acc, lesson) => {
    acc[lesson.category] = (acc[lesson.category] || 0) + 1;
    return acc;
  }, {});
}

module.exports = { lessonData, extraLessonData, lessons, countLessonsByCategory };
