const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const {
  parseUsfmBook,
  parseUsfmZip,
  getReadingStructure,
  clearReadingStructureCaches
} = require('../utils/readingStructure');

// Zip mínimo montado no teste: só local file headers (store ou
// deflate), que é o formato que o parser de produção lê. CRC zerado
// porque o parser não o valida.
function buildZip(entries) {
  const parts = [];
  for (const { name, content, method = 8 } of entries) {
    const nameBuffer = Buffer.from(name, 'utf8');
    const raw = Buffer.from(content, 'utf8');
    const compressed = method === 8 ? zlib.deflateRawSync(raw) : raw;
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4); // versão
    header.writeUInt16LE(method, 8);
    header.writeUInt32LE(compressed.length, 18);
    header.writeUInt32LE(raw.length, 22);
    header.writeUInt16LE(nameBuffer.length, 26);
    parts.push(header, nameBuffer, compressed);
  }
  return Buffer.concat(parts);
}

const MATTHEW_USFM = [
  '\\id MAT - Mateus',
  '\\h Mateus',
  '\\c 1',
  '\\p',
  '\\v 1 Texto do primeiro versículo.',
  '\\s1 Título da seção',
  '\\r (Mc 1.1; Lc 3.23)',
  '\\p',
  '\\v 2 Segundo versículo, e ele disse: \\wj Palavras de Jesus aqui.\\wj* Depois, narrativa.',
  '\\s2 Subtítulo sem paralelas',
  '\\p',
  '\\v 3 Ele chamou: \\wj Vinde \\+nd a mim\\+nd*, todos os cansados.\\wj*',
  '\\c 2',
  '\\p',
  '\\v 1 Capítulo sem título e sem palavras de Jesus.'
].join('\n');

const MARK_USFM = [
  '\\id MRK - Marcos',
  '\\c 1',
  '\\s1 Início do evangelho',
  '\\p',
  '\\v 1 Princípio. \\wj Segue-me.\\wj*'
].join('\n');

function fixtureZip() {
  return buildZip([
    { name: '41-MATporonbv.usfm', content: MATTHEW_USFM, method: 8 },
    { name: '42-MRKporonbv.usfm', content: MARK_USFM, method: 0 },
    { name: 'README.txt', content: 'não é USFM', method: 0 }
  ]);
}

test('parseUsfmBook: título e paralelas caem antes do versículo certo', () => {
  const parsed = parseUsfmBook(MATTHEW_USFM);
  assert.equal(parsed.code, 'MAT');
  const chapter1 = parsed.chapters.get(1);
  assert.deepEqual(chapter1.headings, [
    { verse: 2, level: 1, title: 'Título da seção', parallels: '(Mc 1.1; Lc 3.23)' },
    { verse: 3, level: 2, title: 'Subtítulo sem paralelas', parallels: null }
  ]);
});

test('parseUsfmBook: \\wj dentro do versículo, texto limpo de marcadores', () => {
  const parsed = parseUsfmBook(MATTHEW_USFM);
  assert.deepEqual(parsed.chapters.get(1).redLetter, [
    { verse: 2, text: 'Palavras de Jesus aqui.' },
    { verse: 3, text: 'Vinde a mim, todos os cansados.' }
  ]);
});

test('parseUsfmBook: capítulo sem título é ok com listas vazias', () => {
  const parsed = parseUsfmBook(MATTHEW_USFM);
  assert.deepEqual(parsed.chapters.get(2), { headings: [], redLetter: [] });
});

test('parseUsfmZip: deflate e store, código USFM vira slug do app', () => {
  const index = parseUsfmZip(fixtureZip());
  assert.deepEqual([...index.keys()].sort(), ['mark', 'matthew']);
  assert.equal(index.get('mark').get(1).headings[0].title, 'Início do evangelho');
  assert.deepEqual(index.get('mark').get(1).redLetter, [
    { verse: 1, text: 'Segue-me.' }
  ]);
});

test('parseUsfmZip: zip sem livro reconhecido falha, sem inventar', () => {
  const zip = buildZip([{ name: 'x.usfm', content: '\\id XXX\n\\c 1\n\\v 1 Nada.' }]);
  assert.throws(() => parseUsfmZip(zip), /Nenhum livro USFM/);
});

test('getReadingStructure: capítulo válido com estrutura e atribuição', async (t) => {
  clearReadingStructureCaches();
  const zip = fixtureZip();
  t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    status: 200,
    headers: { get: () => String(zip.length) },
    arrayBuffer: async () => zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength)
  }));
  const data = await getReadingStructure('matthew', 1);
  assert.equal(data.status, 'ok');
  assert.equal(data.bookId, 'matthew');
  assert.equal(data.chapter, 1);
  assert.equal(data.headings.length, 2);
  assert.equal(data.redLetter.length, 2);
  assert.match(data.attribution, /Open Nova Bíblia Viva \(ONBV\)/);
  assert.match(data.attribution, /CC BY-SA 4\.0/);
  assert.match(data.attribution, /eBible\.org/);

  const semTitulo = await getReadingStructure('matthew', 2);
  assert.deepEqual(semTitulo, {
    bookId: 'matthew',
    chapter: 2,
    attribution: data.attribution,
    status: 'ok',
    headings: [],
    redLetter: []
  });
  clearReadingStructureCaches();
});

test('getReadingStructure: livro ou capítulo inválido devolve null', async () => {
  assert.equal(await getReadingStructure('livro-inventado', 1), null);
  assert.equal(await getReadingStructure('matthew', 99), null);
  assert.equal(await getReadingStructure('matthew', 0), null);
  assert.equal(await getReadingStructure('matthew', 'x'), null);
});

test('getReadingStructure: fonte indisponível sem cache é unavailable', async (t) => {
  clearReadingStructureCaches();
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('rede fora'); });
  const data = await getReadingStructure('matthew', 1);
  assert.equal(data.status, 'unavailable');
  assert.deepEqual(data.headings, []);
  assert.deepEqual(data.redLetter, []);
  assert.match(data.attribution, /CC BY-SA 4\.0/);
  clearReadingStructureCaches();
});
