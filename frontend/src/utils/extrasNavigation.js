// Navegação interna dos Extras: todo cartão da vitrine abre o detalhe
// dentro do app (módulo + item), sem link de saída. Antes, Curiosidades
// e Teologia caíam na coleção estática genérica e os cartões eram inertes,
// embora as telas reais (API + quiz/estudo) já existissem em rotas soltas.

export const EXTRAS_MODULES_WITH_DETAIL = [
  'review',
  'teologia',
  'arqueologia',
  'lexicon',
  'curiosidades',
  'videos',
  'estudos',
  'pratica'
];

// Rota interna do detalhe de um item da vitrine dos Extras.
export function extrasItemRoute(moduleId, itemId) {
  if (!EXTRAS_MODULES_WITH_DETAIL.includes(moduleId)) return '/extras';
  const base = `/extras/${moduleId}`;
  return itemId ? `${base}?item=${encodeURIComponent(itemId)}` : base;
}

// Item pedido na URL (?item=...), ou null.
export function requestedExtrasItem(search) {
  try {
    const params = new URLSearchParams(search || '');
    const item = params.get('item');
    return item ? item.trim() || null : null;
  } catch {
    return null;
  }
}

// A vitrine de Teologia usa ids teologia-1..7 na ordem da trilha real.
// Devolve o índice (0-based) da lição correspondente, ou -1.
export function theologyLessonIndexFromItemId(itemId) {
  const match = /^teologia-(\d+)$/.exec(String(itemId || ''));
  if (!match) return -1;
  const index = Number(match[1]) - 1;
  return index >= 0 ? index : -1;
}

// Pilha de origem das referências cruzadas: abrir Romanos 5:8 a partir de
// João 3:16 guarda a origem para o "voltar" retornar à passagem de origem
// dentro do app (não ao histórico anterior do navegador).
export function pushCrossReferenceOrigin(stack, origin) {
  if (!origin?.bookId || !origin?.chapter) return Array.isArray(stack) ? stack : [];
  return [...(Array.isArray(stack) ? stack : []), origin];
}

export function popCrossReferenceOrigin(stack) {
  const list = Array.isArray(stack) ? stack : [];
  if (!list.length) return { origin: null, stack: [] };
  return { origin: list[list.length - 1], stack: list.slice(0, -1) };
}

export function crossReferenceOriginLabel(origin) {
  if (!origin) return '';
  const name = origin.bookName || origin.bookId;
  return origin.verse
    ? `${name} ${origin.chapter}:${origin.verse}`
    : `${name} ${origin.chapter}`;
}
