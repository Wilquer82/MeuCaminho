// Catálogo honesto de traduções da leitura: allowlist explícita por id,
// com nome canônico nosso — nunca regex por ano no nome/id da fonte.
// Verificado na fonte em 20/12/2026
// (GET api.midvash.com/v1/versions?language=pt-BR, campo copyright de
// cada versão, e capítulo real de Gênesis 1 / Mateus 1 por versão):
// - onbv: Open Nova Bíblia Viva, CC BY-SA 4.0 (Biblica), AT+NT.
// - arc1911: Almeida Revista e Corrigida (Lisboa, 1911), domínio
//   público, servida pela bible-api.com, AT+NT.
// - almeida-livre: Bíblia Livre (Almeida 1819), CC BY 4.0 Brasil,
//   menção obrigatória da obra, AT+NT.
// - bpm: Bíblia Portuguesa Mundial, domínio público (eBible.org),
//   AT+NT, ainda rascunho em revisão — rotulada como tal.
// - nva: Bíblia Nova Versão de Acesso Livre, CC BY-SA 4.0,
//   baseada na Unlocked Literal Bible, AT+NT.
// - blpt: Bíblia Livre Para Todos, © 2022 Free Bible Ministry,
//   CC BY-SA 4.0, SÓ Novo Testamento (27 livros, 260 capítulos;
//   Gênesis 1 responde 404 na fonte).
// - tft: Tradução para Tradutores, © 2018 Ellis W. Deibler, Jr.,
//   CC BY-SA 4.0, SÓ Novo Testamento (idem).
// ACF/NVI/ARA/NAA/NTLH/NVT e demais de editora: fora, sempre —
// arquivo em repositório público não licencia o texto.
const CATALOG = [
  { id: 'onbv', name: 'Open Nova Bíblia Viva', shortName: 'ONBV', language: 'pt-BR', coverage: 'full', totalBooks: 66, totalChapters: 1189, license: 'CC BY-SA 4.0', attribution: 'Biblica® Open Nova Bíblia Viva™ (ONBV), © 2007, 2010 Biblica, Inc. Licença CC BY-SA 4.0.' },
  { id: 'arc1911', name: 'Almeida Revista e Corrigida (Lisboa, 1911)', shortName: 'ARC 1911', language: 'pt-BR', coverage: 'full', totalBooks: 66, totalChapters: 1189, license: 'Domínio público', attribution: 'Almeida Revista e Corrigida (Lisboa, 1911) — domínio público.' },
  { id: 'almeida-livre', name: 'Bíblia Livre (Almeida 1819)', shortName: 'Bíblia Livre', language: 'pt-BR', coverage: 'full', totalBooks: 66, totalChapters: 1189, license: 'CC BY 4.0 Brasil', attribution: 'Bíblia Livre (BLIVRE), © 2018 Diego Santos, Mario Sérgio e Marco Teles. Licença CC BY 4.0 Brasil, com menção obrigatória da obra.' },
  { id: 'bpm', name: 'Bíblia Portuguesa Mundial', shortName: 'BPM', language: 'pt-BR', coverage: 'full', totalBooks: 66, totalChapters: 1189, license: 'Domínio público', note: 'Rascunho em revisão', attribution: 'Bíblia Portuguesa Mundial (BPM) — domínio público, via eBible.org. Tradução ainda em revisão.' },
  { id: 'nva', name: 'Bíblia Nova Versão de Acesso Livre', shortName: 'NVA', language: 'pt-BR', coverage: 'full', totalBooks: 66, totalChapters: 1189, license: 'CC BY-SA 4.0', attribution: 'Bíblia Nova Versão de Acesso Livre (NVA). Licença CC BY-SA 4.0. Baseada na Unlocked Literal Bible (biblianva.com.br).' },
  { id: 'blpt', name: 'Bíblia Livre Para Todos', shortName: 'BLPT', language: 'pt-BR', coverage: 'nt', totalBooks: 27, totalChapters: 260, license: 'CC BY-SA 4.0', note: 'Só o Novo Testamento', attribution: 'Bíblia Livre Para Todos (BLPT), © 2022 Free Bible Ministry, Inc. Licença CC BY-SA 4.0, via eBible.org.' },
  { id: 'tft', name: 'Tradução para Tradutores', shortName: 'TFT', language: 'pt-BR', coverage: 'nt', totalBooks: 27, totalChapters: 260, license: 'CC BY-SA 4.0', note: 'Só o Novo Testamento', attribution: 'Tradução para Tradutores (TFT), © 2018 Ellis W. Deibler, Jr. Licença CC BY-SA 4.0, via eBible.org.' }
];
const ARC1911 = CATALOG[1];
const ONBV = CATALOG[0];
// onbv/arc1911 são servidas pelo app mesmo se a fonte não listar;
// as demais só entram quando a fonte confirma que as serve.
const ALWAYS_SERVED = new Set(['onbv', 'arc1911']);

function licensedTranslations(translations = []) {
  const present = new Set(
    translations.map((version) => String(version.id || version.slug || '').toLowerCase())
  );
  return CATALOG
    .filter((version) => ALWAYS_SERVED.has(version.id) || present.has(version.id))
    .map((version) => ({ ...version }));
}

function getTranslation(id) {
  const key = String(id || '').trim().toLowerCase();
  return CATALOG.find((version) => version.id === (ID_ALIASES[key] || key)) || null;
}

// Nome de exibição canônico por id do catálogo — o id cru nunca vira
// nome para o usuário.
const DISPLAY_NAMES = {
  onbv: 'ONBV — Open Nova Bíblia Viva',
  arc1911: 'Almeida Revista e Corrigida (Lisboa, 1911) — domínio público',
  'almeida-livre': 'Bíblia Livre (Almeida 1819)',
  bpm: 'BPM — Bíblia Portuguesa Mundial (rascunho em revisão)',
  nva: 'NVA — Bíblia Nova Versão de Acesso Livre',
  blpt: 'BLPT — Bíblia Livre Para Todos (só Novo Testamento)',
  tft: 'TFT — Tradução para Tradutores (só Novo Testamento)'
};
const ID_ALIASES = {
  nvi: 'onbv',
  alm1911: 'arc1911',
  almeida1911: 'arc1911',
  almeida1819: 'almeida-livre'
};

function canonicalTranslationName(id, fallbackName = '') {
  const key = String(id || '').trim().toLowerCase();
  const canonical = DISPLAY_NAMES[ID_ALIASES[key] || key];
  if (canonical) return canonical;
  const fallback = String(fallbackName || '').trim();
  if (fallback && fallback.toLowerCase() !== key) return fallback;
  return 'Tradução da Bíblia';
}

module.exports = { ARC1911, ONBV, CATALOG, licensedTranslations, canonicalTranslationName, getTranslation };
