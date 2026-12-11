// Definições únicas das métricas exibidas (Home/Perfil/conquistas).
//
// Lições concluídas: nº de lições DISTINTAS do catálogo atual marcadas
// como concluídas em qualquer registro (user.lessonsCompleted,
// Progress.completedLessons ou Lesson.completedBy). Antes era o
// comprimento bruto de user.lessonsCompleted, que contava duplicados e
// IDs legados de lições que não existem mais (seed antigo recriava as
// lições com IDs novos) — daí a oscilação 5 → 1 sem o XP mudar.
//
// Missões cumpridas: missões diárias (dias em America/Sao_Paulo com
// devocional E lição concluídos — a mesma definição da Home) + missões
// de plano (documentos Mission com completedBy). Antes contava só os
// documentos Mission, que nenhum fluxo do app conclui, então ficava 0
// mesmo com a missão do dia cumprida.
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');
const Mission = require('../models/Mission');
const Devotional = require('../models/Devotional');
const XpEvent = require('../models/XpEvent');
const { getSaoPauloDateKey, getSaoPauloDayRange } = require('./dateKey');
const { dailyLessonsToday } = require('./lessonState');

async function countLessonsCompleted(user) {
  const progresses = await Progress.find({ user: user._id }).select('completedLessons');
  const candidateIds = new Set();
  for (const id of user.lessonsCompleted || []) {
    if (id) candidateIds.add(id.toString());
  }
  for (const progress of progresses) {
    for (const id of progress.completedLessons || []) {
      if (id) candidateIds.add(id.toString());
    }
  }
  // Só lições que ainda existem no catálogo; completedBy cobre
  // gravações parciais em que só o lado da lição foi salvo.
  const lessons = await Lesson.find({
    $or: [{ _id: { $in: [...candidateIds] } }, { completedBy: user._id }]
  }).select('_id');
  return new Set(lessons.map(lesson => lesson._id.toString())).size;
}

// Dias (SP) com devocional concluído: eventos de XP + documentos
// Devotional marcados (legado anterior ao XpEvent).
async function devotionalDays(userId) {
  const [events, devotionals] = await Promise.all([
    XpEvent.find({ user: userId, source: 'devotional' }).select('createdAt'),
    Devotional.find({ completedBy: userId }).select('date')
  ]);
  const days = new Set(events.map(event => getSaoPauloDateKey(event.createdAt)));
  for (const devotional of devotionals) {
    if (devotional.date) days.add(getSaoPauloDateKey(devotional.date));
  }
  return days;
}

async function lessonDays(userId) {
  const events = await XpEvent.find({ user: userId, source: 'lesson' }).select('createdAt');
  return new Set(events.map(event => getSaoPauloDateKey(event.createdAt)));
}

async function countMissionsCompleted(user) {
  const [devDays, lesDays, planMissions] = await Promise.all([
    devotionalDays(user._id),
    lessonDays(user._id),
    Mission.countDocuments({ 'completedBy.user': user._id })
  ]);

  const dailyDays = new Set([...devDays].filter(day => lesDays.has(day)));

  // Hoje pode estar cumprido por evidência de reparo sem evento de XP
  // de lição (mesma evidência de GET /missions/me/today): se a Home diz
  // "missão cumprida", o Perfil conta esse dia também.
  const todayKey = getSaoPauloDateKey();
  if (!dailyDays.has(todayKey) && devDays.has(todayKey)) {
    const { start, end } = getSaoPauloDayRange();
    const progressToday = await Progress.exists({
      user: user._id,
      lastAccessed: { $gte: start, $lt: end },
      'completedLessons.0': { $exists: true }
    });
    if (dailyLessonsToday(user) > 0 || progressToday) dailyDays.add(todayKey);
  }

  return {
    missionsCompleted: dailyDays.size + planMissions,
    dailyMissionsCompleted: dailyDays.size,
    planMissionsCompleted: planMissions
  };
}

module.exports = { countLessonsCompleted, countMissionsCompleted };
