const { daysSinceEpoch, getSaoPauloDayStart } = require('./dateKey');
const devotionals = require('../data/devotionals');

// Rodízio determinístico: dias desde epoch (em SP) % tamanho do pool.
// Com 90 entradas, o devocional só repete após 90 dias.
function getDevotionalForDate(date = new Date()) {
  const pool = devotionals;
  const index = ((daysSinceEpoch(date) % pool.length) + pool.length) % pool.length;
  const entry = pool[index];
  return {
    ...entry,
    date: getSaoPauloDayStart(date),
    // Rótulo honesto enquanto a decisão ARC 1911 x ACF não é tomada:
    // 42 textos divergem da ARC 1911 e coincidem com a ACF, então não
    // rotulamos a edição — só a tradição Almeida.
    bibleVersion: entry.bibleVersion || 'Almeida'
  };
}

module.exports = { getDevotionalForDate };
