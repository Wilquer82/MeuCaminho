// Metadados dos estudos do Review para as prévias do Conteúdo Adicional.
// Espelho de backend/data/reviewStudies.js (mesmos ids/títulos): o conteúdo
// completo (contexto, léxico, reflexões e texto bíblico ao vivo) vem da API
// GET /api/review/studies — aqui fica só o que a lista precisa exibir.
export const reviewStudies = [
  {
    id: 'salmo-23',
    title: 'O Senhor é o meu pastor',
    theme: 'Confiança',
    reference: 'Salmo 23:1–6',
    summary: 'Um salmo de confiança: Davi descreve Deus como pastor que guia, alimenta e protege, e termina com a certeza de morar na casa do Senhor.',
    minutes: 8,
    xpReward: 30
  },
  {
    id: 'joao-3-16',
    title: 'Deus amou o mundo',
    theme: 'Evangelho',
    reference: 'João 3:16',
    summary: 'No centro do Evangelho de João, Jesus resume a missão dele numa frase: o amor de Deus que entrega o Filho para que quem crê tenha a vida eterna.',
    minutes: 8,
    xpReward: 30
  },
  {
    id: 'genesis-1-1-5',
    title: 'No princípio, Deus criou',
    theme: 'Criação',
    reference: 'Gênesis 1:1–5',
    summary: 'A Bíblia abre com uma afirmação simples e enorme: antes de tudo existir, Deus já era — e é ele quem dá forma, nome e ritmo ao mundo.',
    minutes: 10,
    xpReward: 30
  },
  {
    id: 'romanos-8-28',
    title: 'Todas as coisas cooperam para o bem',
    theme: 'Esperança',
    reference: 'Romanos 8:28',
    summary: 'No capítulo mais esperançoso da carta aos Romanos, Paulo afirma que Deus faz todas as coisas cooperarem para o bem daqueles que o amam.',
    minutes: 8,
    xpReward: 30
  }
];
