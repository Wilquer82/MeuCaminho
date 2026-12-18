// Catálogo honesto de traduções da leitura: allowlist explícita por id,
// com nome canônico nosso — nunca regex por ano no nome/id da fonte.
// O filtro antigo (/1819|1911/) deixava entrar qualquer item da Midvash
// com esses anos: "alm1911" (Almeida 1911, mesma edição da ARC Lisboa
// 1911 já exibida — coluna duplicada) e "almeida-livre" sem o rótulo
// exato. Verificado na fonte em 18/12/2026
// (GET api.midvash.com/v1/versions?language=pt-BR):
// - onbv: Open Nova Bíblia Viva, CC BY-SA 4.0 (Biblica).
// - arc1911: Almeida Revista e Corrigida (Lisboa, 1911), domínio
//   público, servida pela bible-api.com.
// - almeida-livre: Bíblia Livre (Almeida 1819), CC BY 4.0 Brasil,
//   menção obrigatória da obra — entra com o rótulo exato da fonte.
// ACF/NVI/NVT e demais protegidas: fora, sempre.
const CATALOG = [
  { id: 'onbv', name: 'Open Nova Bíblia Viva', language: 'pt-BR' },
  { id: 'arc1911', name: 'Almeida Revista e Corrigida (Lisboa, 1911)', language: 'pt-BR' },
  { id: 'almeida-livre', name: 'Bíblia Livre (Almeida 1819)', language: 'pt-BR' }
];
const ARC1911 = CATALOG[1];
const ONBV = CATALOG[0];

function licensedTranslations(translations = []) {
  const present = new Set(
    translations.map((version) => String(version.id || '').toLowerCase())
  );
  // onbv e arc1911 são servidas pelo app mesmo se a fonte não listar;
  // almeida-livre só entra quando a fonte confirma que a serve.
  return CATALOG.filter((version) => (
    version.id !== 'almeida-livre' || present.has('almeida-livre')
  )).map((version) => ({ ...version }));
}

// Nome de exibição canônico por id do catálogo — o id cru nunca vira
// nome para o usuário (o fallback antigo devolvia "ALMEIDA-LIVRE" em
// maiúsculas e ele vazou para o cabeçalho do comparar no front).
const DISPLAY_NAMES = {
  onbv: 'ONBV — Open Nova Bíblia Viva',
  arc1911: 'Almeida Revista e Corrigida (Lisboa, 1911) — domínio público',
  'almeida-livre': 'Bíblia Livre (Almeida 1819)'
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

module.exports = { ARC1911, ONBV, CATALOG, licensedTranslations, canonicalTranslationName };
