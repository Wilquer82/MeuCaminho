export const additionalContent = [
  {
    id: 'review',
    title: 'Review',
    icon: '🔍',
    source: 'Estudo aprofundado dentro do app',
    description: 'Estudo aprofundado de uma passagem: texto bíblico, contexto histórico, léxico original e perguntas de reflexão — tudo dentro do app, sem sair daqui.',
    accent: '#0ea5e9',
    accentDark: '#0369a1' /* branco sobre ele: 5,93:1 nos dois temas */
  },
  {
    id: 'teologia',
    title: 'Teologia',
    icon: '📚',
    source: 'Conteúdo local em JSON / CMS',
    description: 'Credos, doutrinas e estudos sistemáticos com estrutura leve e organizada.',
    accent: 'var(--premium)',
    accentDark: '#7c3aed', /* pílula no escuro: branco sobre #7c3aed = 5,70:1 (decisão §7.2) */
    onlineLabel: 'Mais em Teologia',
    onlineUrl: 'https://www.bibliaonline.com.br/'
  },
  {
    id: 'arqueologia',
    title: 'Arqueologia',
    icon: '🏛️',
    source: 'Bible Odyssey',
    description: 'Contexto histórico, geografia, cultura e achados arqueológicos relevantes.',
    accent: '#7c3aed',
    accentDark: '#7c3aed', /* já passa: branco sobre #7c3aed = 5,70:1 */
    onlineLabel: 'Mais em Arqueologia',
    onlineUrl: 'https://www.bibleodyssey.org/'
  },
  {
    id: 'lexicon',
    title: 'Lexicon',
    icon: '🔤',
    source: 'BibleProject Lexicon',
    description: 'Estudo de termos originais em hebraico e grego com apoio lexical.',
    accent: '#0d9488',
    accentDark: '#0f766e', /* pílula no escuro: branco sobre #0f766e = 5,47:1 (decisão §7.2) */
    onlineLabel: 'Mais em Lexicon',
    onlineUrl: 'https://bibleproject.com/'
  },
  {
    id: 'curiosidades',
    title: 'Curiosidades',
    icon: '💡',
    source: 'Got Questions',
    description: 'Perguntas e respostas bíblicas em formato curto, claro e acessível.',
    accent: '#f59e0b',
    accentDark: '#b45309', /* pílula no escuro: branco sobre #b45309 = 5,02:1 (decisão §7.2) */
    onlineLabel: 'Mais em Curiosidades',
    onlineUrl: 'https://www.gotquestions.org/'
  },
  {
    id: 'videos',
    title: 'Vídeos',
    icon: '🎬',
    source: 'BibleProject • YouTube',
    description: 'Conteúdo visual por tema, livro e contexto com playlist leve e offline-ready.',
    accent: '#ef4444',
    accentDark: '#b91c1c', /* pílula no escuro: branco sobre #b91c1c = 6,47:1 (decisão §7.2) */
    onlineLabel: 'Mais vídeos',
    onlineUrl: 'https://www.youtube.com/results?search_query=bible+project'
  },
  {
    id: 'estudos',
    title: 'Estudos de livro',
    icon: '🧭',
    source: 'Conteúdo local em JSON',
    description: 'Visão geral de livros bíblicos, temas centrais e trilhas de leitura.',
    accent: '#14b8a6',
    accentDark: '#0f766e', /* pílula no escuro: branco sobre #0f766e = 5,47:1 (decisão §7.2) */
    onlineLabel: 'Mais estudos de livro',
    onlineUrl: 'https://www.bibliaonline.com.br/'
  },
  {
    id: 'pratica',
    title: 'Prática espiritual',
    icon: '🙏',
    source: 'Conteúdo local em JSON',
    description: 'Devocionais curtos, oração e passos práticos para viver a fé no cotidiano.',
    accent: '#f97316',
    accentDark: '#c2410c', /* pílula no escuro: branco sobre #c2410c = 5,18:1 (decisão §7.2) */
    onlineLabel: 'Mais práticas',
    onlineUrl: 'https://www.desiringgod.org/'
  }
];

export const studyContent = [
  {
    id: 'genesis',
    title: 'Gênesis',
    summary: 'O começo da criação, da promessa e da caminhada do povo de Deus.',
    category: 'Estudo de livro',
    body: [
      'Gênesis introduz a criação, a queda, a promessa de redenção e a formação do povo escolhido.',
      'É o livro da origem: da criação do mundo até a família de Israel.',
      'A leitura ajuda a entender a relação de Deus com o homem e a promessa de restauração.'
    ]
  },
  {
    id: 'salmos',
    title: 'Salmos',
    summary: 'Livro da oração, do louvor e da confiança no tempo de dor.',
    category: 'Estudo de livro',
    body: [
      'Os Salmos expressam a vida inteira do povo de Deus: louvor, pedido, lamento e gratidão.',
      'Eles mostram que a fé não nega a dor, mas leva a pessoa a Deus com sinceridade.',
      'São fundamentais para a vida devocional e para a expressão emocional da fé.'
    ]
  },
  {
    id: 'joao',
    title: 'João',
    summary: 'O evangelho que revela Jesus como a Palavra encarnada e o Filho de Deus.',
    category: 'Estudo de livro',
    body: [
      'João destaca que Jesus é a luz, a vida e a verdade.',
      'O evangelho enfatiza a revelação de Cristo como centro da fé cristã.',
      'A leitura torna a identidade de Jesus mais clara e profunda.'
    ]
  }
];

export const practiceContent = [
  {
    id: 'ora-pela-manha',
    title: 'Oração pela manhã',
    summary: 'Comece o dia entregando a Deus suas prioridades, medos e esperança.',
    category: 'Prática espiritual',
    body: [
      'Ore antes de abrir mensagens, redes sociais ou tarefas do dia.',
      'Entregue a Deus a agenda, as pessoas e as decisões importantes.',
      'Peça discernimento, paz e coragem para viver com sabedoria.'
    ]
  },
  {
    id: 'leitura-diaria',
    title: 'Leitura diária',
    summary: 'Um pouco da Palavra todos os dias forma o coração e fortalece a mente.',
    category: 'Prática espiritual',
    body: [
      'Leia pelo menos um trecho pequeno, com atenção e oração.',
      'Pergunte: o que Deus está me dizendo hoje?',
      'Aplique uma verdade em uma decisão concreta do seu dia.'
    ]
  },
  {
    id: 'escrever-verdades',
    title: 'Escrever verdades',
    summary: 'Registrar a Palavra ajuda a guardar a fé e a alimentar a memória espiritual.',
    category: 'Prática espiritual',
    body: [
      'Escreva uma frase que chamou sua atenção durante a leitura.',
      'Repita-a em oração e reflita sobre como ela pode transformar sua rotina.',
      'Guarde suas anotações como um mapa de crescimento espiritual.'
    ]
  }
]