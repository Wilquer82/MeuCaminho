const XpEvent = require('../models/XpEvent');

// Nível = 1 + (XP total / 2000). Antes só era recalculado ao completar
// missão — o XP de lição, Bíblia, devocional e quiz não subia o nível.
function recalcLevel(xp) {
  return Math.floor(Math.max(0, xp || 0) / 2000) + 1;
}

// Único caminho de ganho de XP: atualiza xp + nível e registra o evento.
// Não salva o usuário — quem chama salva (evita save duplo).
async function addXp(user, amount, source = 'other', ref = null) {
  if (!amount) return user;
  user.xp = (user.xp || 0) + amount;
  user.level = recalcLevel(user.xp);
  try {
    await XpEvent.create({
      user: user._id,
      amount,
      source,
      ...(ref?.refType && ref?.refId ? { refType: ref.refType, refId: ref.refId } : {})
    });
  } catch (err) {
    // XP nunca deve ser perdido por falha no log.
    console.warn('⚠️ Falha ao registrar XpEvent:', err.message);
  }
  return user;
}

module.exports = { recalcLevel, addXp };
