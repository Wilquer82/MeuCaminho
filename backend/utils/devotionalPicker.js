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
    bibleVersion: entry.bibleVersion || 'ACF'
  };
}

module.exports = { getDevotionalForDate };
