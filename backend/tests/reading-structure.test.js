const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const {
  parseUsfmBook,
  parseUsfmZip,
  cleanHeadingTitle,
  mergeStructureIndexes,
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
  const red = parsed.chapters.get(1).redLetter;
  assert.deepEqual(red.map(({ verse, text }) => ({ verse, text })), [
    { verse: 2, text: 'Palavras de Jesus aqui.' },
    { verse: 3, text: 'Vinde a mim, todos os cansados.' }
  ]);
  // ratio: posição da fala dentro do versículo da BPM (separa Jesus
  // do interlocutor quando a tradução exibida difere).
  assert.ok(red[0].ratio > 0.3 && red[0].ratio < 0.8, `ratio v2=${red[0].ratio}`);
  assert.ok(red[1].ratio > 0 && red[1].ratio < 0.5, `ratio v3=${red[1].ratio}`);
});

test('parseUsfmBook: capítulo sem título é ok com listas vazias', () => {
  const parsed = parseUsfmBook(MATTHEW_USFM);
  assert.deepEqual(parsed.chapters.get(2), { headings: [], redLetter: [] });
});

test('parseUsfmZip: deflate e store, código USFM vira slug do app', () => {
  const index = parseUsfmZip(fixtureZip());
  assert.deepEqual([...index.keys()].sort(), ['mark', 'matthew']);
  assert.equal(index.get('mark').get(1).headings[0].title, 'Início do evangelho');
  const markRed = index.get('mark').get(1).redLetter;
  assert.equal(markRed.length, 1);
  assert.equal(markRed[0].verse, 1);
  assert.equal(markRed[0].text, 'Segue-me.');
  assert.ok(markRed[0].ratio > 0 && markRed[0].ratio < 1);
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
  assert.match(data.attribution, /Tradução para Tradutores/);
  assert.match(data.attribution, /Bíblia Portuguesa Mundial/);
  assert.match(data.attribution, /CC BY-SA/);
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
  assert.match(data.attribution, /CC BY-SA/);
  clearReadingStructureCaches();
});

test('cleanHeadingTitle: referência do trecho sai, tema fica', () => {
  assert.equal(cleanHeadingTitle('Mateus 27.1–2'), null);
  assert.equal(
    cleanHeadingTitle('TEMA: Os líderes levam Jesus ao governador.'),
    'Os líderes levam Jesus ao governador.'
  );
  assert.equal(
    cleanHeadingTitle('Mateus 27.32–44 Crucificam Jesus junto com dois bandidos.'),
    'Crucificam Jesus junto com dois bandidos.'
  );
  assert.equal(cleanHeadingTitle('Enterram Jesus'), 'Enterram Jesus');
});

test('mergeStructureIndexes: títulos de uma fonte, vermelho da outra', () => {
  const headings = new Map([['matthew', new Map([[27, {
    headings: [{ verse: 1, level: 1, title: 'Tema', parallels: null }],
    redLetter: []
  }]])]]);
  const red = new Map([['matthew', new Map([[27, {
    headings: [],
    redLetter: [{ verse: 11, text: '“Você o diz.”' }]
  }]])]]);
  const merged = mergeStructureIndexes(headings, red);
  assert.equal(merged.get('matthew').get(27).headings[0].title, 'Tema');
  assert.equal(merged.get('matthew').get(27).redLetter[0].verse, 11);
  assert.equal(mergeStructureIndexes(headings, null).get('matthew').get(27).redLetter.length, 0);
});

// Zip com data descriptor: tamanhos zerados no header local, flag bit 3,
// descriptor após os dados e central directory completo no fim.
function buildDataDescriptorZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, content } of entries) {
    const nameBuffer = Buffer.from(name, 'utf8');
    const raw = Buffer.from(content, 'utf8');
    const compressed = zlib.deflateRawSync(raw);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x08, 6); // flag: data descriptor
    header.writeUInt16LE(8, 8); // deflate
    header.writeUInt16LE(nameBuffer.length, 26);
    const descriptor = Buffer.alloc(16);
    descriptor.writeUInt32LE(0x08074b50, 0);
    descriptor.writeUInt32LE(compressed.length, 8);
    descriptor.writeUInt32LE(raw.length, 12);
    locals.push(header, nameBuffer, compressed, descriptor);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x08, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuffer.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuffer);
    offset += 30 + nameBuffer.length + compressed.length + descriptor.length;
  }
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, eocd]);
}

test('parseUsfmZip: zip com data descriptor lê pelo central directory', () => {
  const zip = buildDataDescriptorZip([
    { name: '41-MATportft.usfm', content: MATTHEW_USFM }
  ]);
  const index = parseUsfmZip(zip);
  assert.equal(index.get('matthew').get(1).headings[0].title, 'Título da seção');
  assert.equal(index.get('matthew').get(1).redLetter.length, 2);
});
