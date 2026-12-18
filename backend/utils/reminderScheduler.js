// Agendador do lembrete diário dentro do processo existente (sem cron
// pago). Limitação honesta: no Render grátis o serviço dorme sem uso e
// o lembrete atrasa até ele acordar; com o keep-alive externo
// (UptimeRobot em /health a cada 5 min, configurado por Wilquer) o
// processo fica de pé e o horário é respeitado.
const User = require('../models/User');
const Devotional = require('../models/Devotional');
const XpEvent = require('../models/XpEvent');
const Progress = require('../models/Progress');
const PushSubscription = require('../models/PushSubscription');
const { getSaoPauloDateKey, getSaoPauloDayRange } = require('./dateKey');
const { dailyLessonsToday } = require('./lessonState');
const { isReminderDue, buildReminderPayload } = require('./reminders');
const { sendToUser } = require('./push');

async function pendingToday(user, now) {
  const { start, end } = getSaoPauloDayRange(now);
  const devotional = await Devotional.findToday();
  const devotionalCompleted = devotional
    ? devotional.completedBy.some((id) => id.toString() === user._id.toString())
    : true;

  let lessonCompleted = dailyLessonsToday(user) > 0;
  if (!lessonCompleted) {
    const [lessonXpToday, progressToday] = await Promise.all([
      XpEvent.exists({ user: user._id, source: 'lesson', createdAt: { $gte: start, $lt: end } }),
      Progress.exists({
        user: user._id,
        lastAccessed: { $gte: start, $lt: end },
        'completedLessons.0': { $exists: true }
      })
    ]);
    lessonCompleted = Boolean(lessonXpToday || progressToday);
  }

  return { lessonPending: !lessonCompleted, devotionalPending: !devotionalCompleted };
}

async function runReminderTick(now = new Date(), sender) {
  const todayKey = getSaoPauloDateKey(now);
  const candidates = await User.find({
    'notificationPrefs.enabled': true,
    'notificationPrefs.lastReminderDateKey': { $ne: todayKey }
  }).select('name streak dailyLessonsCompleted notificationPrefs');

  let sent = 0;
  for (const user of candidates) {
    if (!isReminderDue(user.notificationPrefs, now)) continue;

    const hasSubscription = await PushSubscription.exists({ user: user._id });
    if (!hasSubscription) continue;

    // Reivindica o dia ANTES de enviar, com condição atômica: reinício
    // do servidor ou tick duplicado não manda duas vezes.
    const claimed = await User.findOneAndUpdate(
      {
        _id: user._id,
        'notificationPrefs.enabled': true,
        'notificationPrefs.lastReminderDateKey': { $ne: todayKey }
      },
      { $set: { 'notificationPrefs.lastReminderDateKey': todayKey } },
      { new: true }
    );
    if (!claimed) continue;

    const pending = await pendingToday(user, now);
    if (!pending.lessonPending && !pending.devotionalPending) continue; // já fez: silêncio

    const payload = buildReminderPayload({
      name: user.name,
      streak: user.streak,
      ...pending
    });
    const results = await sendToUser(user._id, payload, sender);
    if (results.some((r) => r.ok)) sent += 1;
  }
  return { candidates: candidates.length, sent };
}

function startReminderScheduler() {
  if (process.env.REMINDERS_ENABLED === 'false') return null;
  const tick = () => {
    runReminderTick().catch((err) => {
      console.warn(`⚠️ Lembrete diário falhou: ${err.message}`);
    });
  };
  // Primeiro tick logo após subir: se o servidor acordou depois do
  // horário (Render grátis), o lembrete atrasado ainda sai hoje.
  const first = setTimeout(tick, 15000);
  const interval = setInterval(tick, 60 * 1000);
  if (first.unref) first.unref();
  if (interval.unref) interval.unref();
  return interval;
}

module.exports = { runReminderTick, startReminderScheduler, pendingToday };
