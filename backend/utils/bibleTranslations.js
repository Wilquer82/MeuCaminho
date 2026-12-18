// Catálogo honesto de traduções da leitura: só as já licenciadas/
// documentadas no app. A fonte lista muitas outras, inclusive
// protegidas; elas não são expostas no seletor nem na comparação.
const ARC1911 = {
  id: 'arc1911',
  name: 'Almeida Revista e Corrigida (Lisboa, 1911)',
  language: 'pt-BR'
};
const ONBV = { id: 'onbv', name: 'Open Nova Bíblia Viva', language: 'pt-BR' };

function licensedTranslations(translations = []) {
  const allowed = translations.filter((version) => {
    const id = String(version.id || '').toLowerCase();
    const name = String(version.name || '');
    return id === 'onbv' || id === 'arc1911' || /1819|1911/.test(id) || /1819|1911/.test(name);
  });
  const byId = new Map(allowed.map((version) => [version.id, version]));
  if (!byId.has('onbv')) byId.set('onbv', ONBV);
  if (!byId.has('arc1911')) byId.set('arc1911', ARC1911);
  return [...byId.values()].sort((a, b) => (
    a.id === 'onbv' ? -1 : b.id === 'onbv' ? 1 : a.name.localeCompare(b.name)
  ));
}

module.exports = { ARC1911, ONBV, licensedTranslations };
