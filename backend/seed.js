const mongoose = require('mongoose');
require('dotenv').config();

const Lesson = require('./models/Lesson');
const Plan = require('./models/Plan');
const Devotional = require('./models/Devotional');
const Curiosity = require('./models/Curiosity');
const Mission = require('./models/Mission');
const QuizQuestion = require('./models/QuizQuestion');
const TheologyUnit = require('./models/TheologyUnit');
const User = require('./models/User');

const { lessonData, extraLessonData } = require('./data/lessons');
const { assertSeedAllowed } = require('./utils/seedGuard');

const devotionalData = {
  date: new Date(),
  title: 'A paz que excede o entendimento',
  bibleReference: 'Filipenses 4:6-7',
  bibleText: 'Não andeis ansiosos por coisa alguma; antes, em tudo, sejam conhecidas diante de Deus as vossas petições; e a paz de Deus, que excede todo o entendimento, guardará os vossos corações e os vossos pensamentos em Cristo Jesus.',
  bibleVersion: 'Almeida',
  reflection: 'A paz de Deus não nasce da ausência de problemas, mas da presença de Cristo no meio deles. Quando entregamos nossas preocupações ao Senhor, Ele nos guarda em um descanso que a mente humana não consegue produzir.',
  meditationQuestion: 'Qual preocupação você precisa entregar hoje ao Senhor?',
  prayer: 'Senhor, eu te entrego minhas angústias e peço a paz que só vem de Ti. Guarda meu coração e me ajuda a confiar em Teu cuidado.',
  category: 'fé',
  author: 'Meu Caminho de Luz',
  source: 'Filipenses 4:6-7'
};

const planData = [
  {
    name: 'Plano de Gênesis',
    description: 'Estudo inicial do Pentateuco com foco em criação, promessa e fé.',
    type: 'categoria',
    category: 'pentateuco',
    totalDays: 30,
    icon: '📖',
    color: '#2E7D32',
    unlockRequirement: 0
  },
  {
    name: 'Plano de Salmos',
    description: 'Exploração da linguagem emocional e espiritual dos salmos.',
    type: 'categoria',
    category: 'poeticos',
    totalDays: 30,
    icon: '🎵',
    color: '#F9A825',
    unlockRequirement: 0
  },
  {
    name: 'Plano dos Evangelhos',
    description: 'Leitura do ministério e do chamado de Jesus.',
    type: 'categoria',
    category: 'evangelhos',
    totalDays: 30,
    icon: '✨',
    color: '#1976D2',
    unlockRequirement: 0
  }
];

const curiosityData = [
  {
    title: 'A criação no começo da Bíblia',
    content: 'No texto hebraico, o verbo “criou” aparece no início do relato, mostrando que a criação é obra exclusiva de Deus e não resultado de forças naturais ou mitológicas.',
    category: 'histórica',
    bibleReference: 'Gênesis 1:1',
    source: 'Bíblia e contextos antigos',
    sourceUrl: 'https://www.bibliaonline.com.br',
    image: ''
  },
  {
    title: 'Por que o hebraico destaca o coração?',
    content: 'No contexto bíblico, o coração representa a vontade, o juízo e a íntima vida espiritual do ser humano, não somente as emoções.',
    category: 'hebraico',
    bibleReference: 'Provérbios 4:23',
    source: 'Lexicon Hebraico',
    sourceUrl: 'https://example.com',
    image: ''
  }
];

const missionData = [
  {
    title: 'Primeiro passo no caminho',
    description: 'Complete sua primeira lição do dia para iniciar a rotina.',
    type: 'diária',
    requirement: { type: 'lessons', target: 1 },
    xpReward: 50,
    medalReward: '🌱',
    titleReward: 'Iniciante'
  },
  {
    title: 'Consistência semanal',
    description: 'Mantenha uma sequência de estudos durante a semana.',
    type: 'semanal',
    requirement: { type: 'streak', target: 3 },
    xpReward: 80,
    medalReward: '🔥',
    titleReward: 'Constante'
  }
];

const quizData = [
  {
    question: 'Qual versículo mostra a promessa de Deus a Abraão?',
    options: ['Gênesis 12:1', 'Gênesis 1:1', 'Salmo 23:1', 'Mateus 4:19'],
    correctIndex: 0,
    explanation: 'A chamada de Abraão aparece em Gênesis 12:1, quando Deus lhe manda sair e promete fazer dele uma grande nação.',
    difficulty: 'básico',
    xpReward: 15,
    category: 'conhecimento'
  },
  {
    question: 'Qual é a ideia central do Salmo 23?',
    options: ['O Senhor é o meu pastor', 'Os homens devem ser ricos', 'O mundo é caótico', 'Deus está distante'],
    correctIndex: 0,
    explanation: 'O salmo enfatiza cuidado, direção, descanso e proteção do Senhor.',
    difficulty: 'básico',
    xpReward: 15,
    category: 'citação'
  }
];

const theologyData = [
  {
    title: 'A criação e a soberania de Deus',
    order: 1,
    description: 'Entenda como a Bíblia revela a criação como ato soberano do Criador.',
    topics: ['Criação', 'Soberania', 'Providência'],
    bibleReferences: ['Gênesis 1:1', 'Salmo 24:1'],
    sources: [{ name: 'Confissão de Westminster', url: 'https://example.com' }],
    isPremium: false,
    xpReward: 50
  },
  {
    title: 'A fé e a justiça de Deus',
    order: 2,
    description: 'Estudo dos fundamentos da fé e da confiança no Senhor.',
    topics: ['Fé', 'Justiça', 'Promises'],
    bibleReferences: ['Hebreus 11:1', 'Romanos 1:17'],
    sources: [{ name: 'Teologia básica', url: 'https://example.com' }],
    isPremium: false,
    xpReward: 50
  }
];

async function seed() {
  // Trava ANTES de conectar: produção nunca; fora dela, só com
  // --force-destructive + SEED_CONFIRM=APAGAR-TUDO (ver utils/seedGuard.js).
  assertSeedAllowed();
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Conectado ao MongoDB para seed');

    await Promise.all([
      User.deleteMany({}),
      Lesson.deleteMany({}),
      Plan.deleteMany({}),
      Devotional.deleteMany({}),
      Curiosity.deleteMany({}),
      Mission.deleteMany({}),
      QuizQuestion.deleteMany({}),
      TheologyUnit.deleteMany({})
    ]);

    const createdLessons = await Lesson.insertMany([...lessonData, ...extraLessonData]);

    // Lições do plano são as da categoria dele — nunca por posição na
    // lista (isso ligava cada plano à lição de outro tema).
    const createdPlans = await Plan.insertMany(
      planData.map((plan) => ({
        ...plan,
        lessons: createdLessons
          .filter((lesson) => lesson.category === plan.category)
          .sort((a, b) => (a.unit || 1) - (b.unit || 1) || a.order - b.order)
          .map((lesson) => lesson._id)
      }))
    );

    await Devotional.create({
      ...devotionalData,
      date: new Date()
    });

    await Curiosity.insertMany(curiosityData);
    await Mission.insertMany(missionData);
    await QuizQuestion.insertMany(quizData);
    await TheologyUnit.insertMany(theologyData);

    const demoPassword = '123456';
    const demoUser = await User.create({
      name: 'Usuário Demo',
      email: 'demo@verbovivo.com',
      password: demoPassword
    });

    console.log('✅ Seed concluído');
    console.log('Login demo:');
    console.log('Email: demo@verbovivo.com');
    console.log('Senha: 123456');
    console.log('Usuário criado:', demoUser.email);

    process.exit(0);
  } catch (error) {
    console.error('❌ Erro no seed:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  seed().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = { seed };
