// Liga semanal — ranking por XP ganho na semana (últimos 7 dias civis de SP).
// Fonte única: XpEvent (mesma base de GET /progress/weekly-xp).
// Tiers (XP na semana): Bronze 0–99, Prata 100–299, Ouro 300+.
// O usuário sem XP na semana fica abaixo de todos os ranqueados, com tier Bronze.
const XpEvent = require('../models/XpEvent');
const { getSaoPauloDayStart } = require('./dateKey');

const TIER_THRESHOLDS = { OURO: 300, PRATA: 100 };

function tierForXpWeek(xpWeek) {
  if (xpWeek >= TIER_THRESHOLDS.OURO) return 'Ouro';
  if (xpWeek >= TIER_THRESHOLDS.PRATA) return 'Prata';
  return 'Bronze';
}

function getWeekStart() {
  return new Date(getSaoPauloDayStart().getTime() - 6 * 86400000);
}

async function getWeeklyRanking() {
  const weekStart = getWeekStart();
  const rows = await XpEvent.aggregate([
    { $match: { createdAt: { $gte: weekStart } } },
    { $group: { _id: '$user', xpWeek: { $sum: '$amount' } } },
    { $sort: { xpWeek: -1, _id: 1 } },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'user'
      }
    },
    { $unwind: '$user' },
    { $project: { _id: 0, userId: '$_id', name: '$user.name', xpWeek: 1 } }
  ]);
  return { weekStart, ranking: rows };
}

// Posição do usuário + vizinhos (2 acima, 2 abaixo) no ranking semanal.
// Quem não tem XP na semana não aparece no aggregate: entra no fim da lista.
async function getLeagueForUser(userId) {
  const { weekStart, ranking } = await getWeeklyRanking();
  const meIndex = ranking.findIndex(row => String(row.userId) === String(userId));
  const xpWeek = meIndex >= 0 ? ranking[meIndex].xpWeek : 0;
  const position = meIndex >= 0 ? meIndex + 1 : ranking.length + 1;

  // Lista ordenada incluindo o usuário (mesmo sem XP) para extrair vizinhos.
  const full = meIndex >= 0
    ? ranking
    : [...ranking, { userId, name: null, xpWeek: 0 }];
  const myPos = meIndex >= 0 ? meIndex : full.length - 1;
  const neighbors = full
    .slice(Math.max(0, myPos - 2), myPos + 3)
    .map((row, i) => {
      const rank = Math.max(0, myPos - 2) + i + 1;
      return {
        rank,
        userId: row.userId,
        name: row.name,
        xpWeek: row.xpWeek,
        isMe: String(row.userId) === String(userId)
      };
    });

  return {
    weekStart,
    xpWeek,
    position,
    tier: tierForXpWeek(xpWeek),
    totalRanked: ranking.length,
    neighbors
  };
}

module.exports = { tierForXpWeek, getWeekStart, getWeeklyRanking, getLeagueForUser };
