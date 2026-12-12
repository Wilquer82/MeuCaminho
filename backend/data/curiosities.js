// Curiosidades com fonte e aprofundamento dentro do app.
//
// Antes: textos curtos atribuídos a "Got Questions" sem passagem nem
// verificação, e mock no frontend com fatos não conferidos. Agora cada
// curiosidade nasce de uma passagem e/ou palavra original já licenciada
// no app (ARC 1911 domínio público; Strong's/Open Scriptures CC-BY-SA),
// com aprofundamento autoral em português, ligação para o estudo de
// palavra quando existe e quiz curto valendo +10 XP uma única vez.
// Fato sem fonte verificável não entra.

const CURIOSITY_XP = 10;
const SOURCE_PASSAGE = 'Passagem: Almeida Revista e Corrigida (Lisboa, 1911) — domínio público';
const SOURCE_STRONG = "Palavra: Strong's (James Strong, 1890/1894, domínio público), edição Open Scriptures (CC-BY-SA)";

const curiosities = [
  {
    id: 'salmo-136-refrao',
    title: 'O refrão que se repete 26 vezes',
    category: 'texto bíblico',
    summary: 'O Salmo 136 tem 26 versículos e todos terminam do mesmo jeito.',
    body: [
      'Cada versículo do Salmo 136 termina com o refrão “porque a sua benignidade dura para sempre” — são 26 repetições, uma por versículo.',
      'A palavra traduzida por “benignidade” é chesed: amor leal que mantém a aliança. O salmo repete a frase como resposta da congregação, relembrando a história de Israel ato por ato.',
      'Leia o salmo inteiro na Bíblia do app e repare como o refrão transforma história em louvor.'
    ],
    passage: { reference: 'Salmo 136:1', query: 'psalms 136:1' },
    wordStudyId: 'chesed',
    source: `${SOURCE_PASSAGE}. ${SOURCE_STRONG}.`,
    quiz: { question: 'Quantas vezes o refrão aparece no Salmo 136?', options: ['7 vezes', '12 vezes', '26 vezes, uma por versículo'], correctIndex: 2 }
  },
  {
    id: 'salmo-119-maior',
    title: 'O maior capítulo da Bíblia',
    category: 'texto bíblico',
    summary: 'O Salmo 119 tem 176 versículos — e é todo sobre a Palavra de Deus.',
    body: [
      'Com 176 versículos, o Salmo 119 é o capítulo mais longo da Bíblia. Ele é um poema acróstico: 22 seções, uma para cada letra do alfabeto hebraico, com 8 versículos por seção.',
      'Quase todos os versículos falam da instrução de Deus com uma palavra diferente: lei, testemunhos, preceitos, estatutos, mandamentos, juízos e palavra.',
      'A palavra de base é torah — instrução, ensino — a mesma do estudo de palavra do Lexicon.'
    ],
    passage: { reference: 'Salmo 119:105', query: 'psalms 119:105' },
    wordStudyId: 'torah',
    source: `${SOURCE_PASSAGE}. ${SOURCE_STRONG}.`,
    quiz: { question: 'Quantos versículos tem o Salmo 119?', options: ['66', '119', '176'], correctIndex: 2 }
  },
  {
    id: 'bara-so-deus',
    title: 'Um verbo que só Deus faz',
    category: 'hebraico',
    summary: 'Bara, “criar”, só tem Deus como sujeito em toda a Bíblia hebraica.',
    body: [
      'Gênesis 1:1 usa o verbo bara para o criar de Deus. Ao longo do Antigo Testamento, esse verbo aparece sempre com Deus como sujeito — nenhum artesão humano “bara” alguma coisa.',
      'Davi usa a mesma palavra ao pedir um coração novo no Salmo 51:10: criar de novo é obra que só Deus faz.',
      'Abra o estudo da palavra bara no Lexicon para ver a definição clássica de Strong’s.'
    ],
    passage: { reference: 'Gênesis 1:1', query: 'genesis 1:1' },
    wordStudyId: 'bara',
    source: `${SOURCE_PASSAGE}. ${SOURCE_STRONG}.`,
    quiz: { question: 'Quem pode ser sujeito do verbo bara?', options: ['Qualquer artesão', 'Só Deus', 'Os reis de Israel'], correctIndex: 1 }
  },
  {
    id: 'ruach-vento-espirito',
    title: 'Vento, fôlego e Espírito: uma palavra só',
    category: 'hebraico',
    summary: 'Ruach é a mesma palavra para o vento, o fôlego e o Espírito de Deus.',
    body: [
      'Em Gênesis 1:2, o “Espírito de Deus” que se move sobre as águas é ruach — a mesma palavra usada para vento e fôlego.',
      'Em Ezequiel 37, Deus manda profetizar ao ruach para que os ossos secos vivam: vento, fôlego e Espírito se encontram na mesma palavra.',
      'O estudo de ruach no Lexicon mostra a definição e outras passagens.'
    ],
    passage: { reference: 'Gênesis 1:2', query: 'genesis 1:2' },
    wordStudyId: 'ruach',
    source: `${SOURCE_PASSAGE}. ${SOURCE_STRONG}.`,
    quiz: { question: 'Quais sentidos ruach carrega?', options: ['Vento, fôlego e espírito', 'Pedra e altar', 'Lei e tribunal'], correctIndex: 0 }
  },
  {
    id: 'shalom-inteiro',
    title: 'Shalom não é só ausência de guerra',
    category: 'hebraico',
    summary: 'A raiz de shalom fala de integridade: tudo inteiro, no seu lugar.',
    body: [
      'Shalom vem de uma raiz de inteireza. Na bênção de Números 6:26, “te dê a paz” é Deus voltando o rosto para a pessoa e restaurando o seu bem-estar completo.',
      'Por isso shalom aparece em contextos de saúde, prosperidade, segurança e relações restauradas — não só de fim de conflito.',
      'Veja a definição clássica no estudo de shalom do Lexicon.'
    ],
    passage: { reference: 'Números 6:26', query: 'numbers 6:26' },
    wordStudyId: 'shalom',
    source: `${SOURCE_PASSAGE}. ${SOURCE_STRONG}.`,
    quiz: { question: 'A raiz de shalom aponta para quê?', options: ['Inteireza e bem-estar completo', 'Silêncio absoluto', 'Vitória militar'], correctIndex: 0 }
  },
  {
    id: 'agape-amor-que-se-entrega',
    title: 'O amor de 1 Coríntios 13 tem nome grego',
    category: 'grego',
    summary: 'Agape é o amor que se entrega pelo outro, não só um sentimento.',
    body: [
      'Paulo usa agape em todo o capítulo 13 de 1 Coríntios. Na ARC 1911, a palavra aparece como “caridade”: “a maior destas é a caridade”.',
      'Agape descreve amor como decisão e entrega — o amor de Deus em Cristo e o amor que os discípulos são chamados a praticar.',
      'O estudo de agape no Lexicon traz a definição de Strong’s e o versículo completo.'
    ],
    passage: { reference: '1 Coríntios 13:13', query: '1corinthians 13:13' },
    wordStudyId: 'agape',
    source: `${SOURCE_PASSAGE}. ${SOURCE_STRONG}.`,
    quiz: { question: 'Agape descreve melhor…', options: ['Amor que se entrega pelo outro', 'Atração passageira', 'Amizade de interesses'], correctIndex: 0 }
  },
  {
    id: 'logos-palavra',
    title: '“No princípio era o Verbo” — por que Verbo?',
    category: 'grego',
    summary: 'Logos é palavra, razão e mensagem; João usa o termo para apresentar Jesus.',
    body: [
      'João abre o evangelho com logos: “No princípio era o Verbo, e o Verbo estava com Deus, e o Verbo era Deus”.',
      'Para leitores gregos, logos era a razão que ordena o mundo; para leitores judeus, a palavra criadora de Deus em Gênesis 1. João junta os dois mundos numa pessoa.',
      'Estude logos no Lexicon e depois leia João 1 inteiro na Bíblia do app.'
    ],
    passage: { reference: 'João 1:1', query: 'john 1:1' },
    wordStudyId: 'logos',
    source: `${SOURCE_PASSAGE}. ${SOURCE_STRONG}.`,
    quiz: { question: 'Logos pode significar…', options: ['Palavra, razão e mensagem', 'Templo e altar', 'Rei e exército'], correctIndex: 0 }
  },
  {
    id: 'metanoia-mente-nova',
    title: 'Arrependimento é mudança de mente',
    category: 'grego',
    summary: 'Metanoia junta “depois” e “mente”: pensar de outro jeito e mudar de rumo.',
    body: [
      'Quando Jesus diz “arrependei-vos” em Mateus 4:17, o grego é metanoia: mudança de mente que muda a direção da vida.',
      'Não é só sentir remorso; é enxergar de outro jeito e, por isso, andar de outro jeito — o Reino se aproximou.',
      'O estudo de metanoia no Lexicon aprofunda a palavra com Strong’s e passagem.'
    ],
    passage: { reference: 'Mateus 4:17', query: 'matthew 4:17' },
    wordStudyId: 'metanoia',
    source: `${SOURCE_PASSAGE}. ${SOURCE_STRONG}.`,
    quiz: { question: 'Metanoia é…', options: ['Só remorso', 'Mudança de mente e de rumo', 'Um ritual de purificação'], correctIndex: 1 }
  }
];

function findCuriosity(id) {
  return curiosities.find((item) => item.id === id) || null;
}

module.exports = { CURIOSITY_XP, curiosities, findCuriosity };
