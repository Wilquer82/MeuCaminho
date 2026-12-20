// Estrutura de leitura visual: títulos de seção, referências paralelas
// e palavras de Jesus (vermelho), como nos apps de referência.
//
// As fontes atuais do texto não trazem esses dados (verificado em
// 20/12/2026): a Midvash ONBV devolve só verses[] em texto puro e a
// bible-api.com ARC 1911 também. O USFM da ONBV no eBible.org também
// NÃO traz a estrutura: conferido no zip real em 20/12/2026, são 0
// marcadores \r, 0 \wj e um único \s1 na Bíblia inteira — foi essa a
// causa de Mateus 27 abrir sem títulos/vermelho no reteste do PR #33
// (o zip em si é íntegro, sem data descriptor).
//
// Fontes licenciadas que trazem a estrutura em português, conferidas
// nos zips reais do eBible.org em 20/12/2026:
// - Títulos de seção (NT): "A Bíblia Sagrada, Tradução para
//   Tradutores" (portft, CC BY-SA, © Ellis W. Deibler Jr.), 2.494
//   marcadores \s1. Os títulos vêm em pares referência + "TEMA: ...";
//   servimos só o tema, sem o prefixo (adaptação indicada na
//   atribuição). É NT apenas: capítulo do AT não ganha título
//   inventado.
// - Palavras de Jesus: Bíblia Portuguesa Mundial (porbrbsl, domínio
//   público), 4.580 marcadores \wj em Mateus–Apocalipse. Servimos o
//   versículo e o trecho; o front pinta o trecho quando ele casa com
//   o texto exibido e, quando a tradução exibida difere, pinta a fala
//   entre aspas daquele versículo identificado — nunca narração.
// - Linha de referências sob o título: referências relacionadas do
//   OpenBible.info (CC BY 4.0, já usado nas referências cruzadas),
//   rotuladas como relacionadas, não como paralelas editoriais.
//
// O zip é buscado uma vez, descompactado sem dependência nova (parse
// dos local file headers + zlib.inflateRawSync; métodos store=0 e
// deflate=8) e cacheado por 7 dias em memória, mesmo padrão das
// referências cruzadas (crossReferences.js). Se a rede/parse falhar e
// não houver cache, devolve status 'unavailable' — nenhum título ou
// trecho inventado. Limites de tamanho defensivos para não estourar o
// Render free com zip gigante ou zip bomb.

const zlib = require('node:zlib');
const { BOOKS, bookBySlug } = require('../data/books');
const { getCrossReferenceRefs } = require('./crossReferences');

const READING_STRUCTURE_URL = 'https://ebible.org/Scriptures/portft_usfm.zip';
const RED_LETTER_URL = 'https://ebible.org/Scriptures/porbrbsl_usfm.zip';
const READING_STRUCTURE_ATTRIBUTION =
  'Títulos de seção adaptados de A Bíblia Sagrada, Tradução para ' +
  'Tradutores, © Ellis W. Deibler Jr., sob licença CC BY-SA, via ' +
  'eBible.org. Palavras de Jesus identificadas pela Bíblia ' +
  'Portuguesa Mundial (domínio público), via eBible.org. ' +
  'Referências relacionadas: OpenBible.info, sob licença CC BY 4.0.';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ZIP_BYTES = 20 * 1024 * 1024;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 40 * 1024 * 1024;
const MAX_ENTRIES = 200;

const bookByUsfm = new Map(BOOKS.map((b) => [b.usfm, b]));

let indexCache = null; // { at, index: Map<slug, Map<chapter, {headings, redLetter}>> }
let indexPromise = null;

function fetchWithTimeout(url, ms = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

// --- Zip sem dependência: local file headers sequenciais ---------------
// Cada entrada: assinatura PK\x03\x04, método (0 store, 8 deflate),
// tamanhos, nome e extra, depois os dados comprimidos. Entradas com
// data descriptor (flag bit 3, tamanhos zerados no header) não são
// suportadas: sem os tamanhos não dá para achar a próxima entrada com
// segurança, então o parse falha e a rota responde 'unavailable'.
function extractZipEntries(buffer) {
  if (!Buffer.isBuffer(buffer)) buffer = Buffer.from(buffer);
  if (buffer.length > MAX_ZIP_BYTES) {
    throw new Error(`Zip da estrutura de leitura excede ${MAX_ZIP_BYTES} bytes`);
  }
  try {
    return extractLocalEntries(buffer);
  } catch (err) {
    // Zip com data descriptor (tamanhos zerados no header local) ou
    // outra variação que o passe sequencial não atravessa: os
    // tamanhos e offsets verdadeiros estão no central directory.
    return extractCentralEntries(buffer, err);
  }
}

function inflateEntry(buffer, name, method, compressed, uncompressedSize) {
  if (name.endsWith('/')) return null;
  let content;
  if (method === 0) {
    content = Buffer.from(compressed);
  } else if (method === 8) {
    // maxOutputLength barra zip bomb mesmo se o header mentir o tamanho.
    content = zlib.inflateRawSync(compressed, { maxOutputLength: MAX_FILE_BYTES });
  } else {
    throw new Error(`Método de compressão não suportado no zip: ${method}`);
  }
  if (content.length !== uncompressedSize) {
    throw new Error('Tamanho descompactado diverge do header do zip');
  }
  return content;
}

function checkEntryLimits(count, uncompressedSize, totalBytes) {
  if (uncompressedSize > MAX_FILE_BYTES) {
    throw new Error(`Arquivo do zip excede ${MAX_FILE_BYTES} bytes`);
  }
  if (totalBytes > MAX_TOTAL_BYTES) {
    throw new Error(`Zip descompactado excede ${MAX_TOTAL_BYTES} bytes`);
  }
  if (count >= MAX_ENTRIES) throw new Error('Zip com entradas demais');
}

// Central directory: EOCD no fim do arquivo aponta para os registros
// PK\x01\x02, cada um com método, tamanhos e offset do header local.
function extractCentralEntries(buffer, cause) {
  let eocd = -1;
  const minPos = Math.max(0, buffer.length - 22 - 65536);
  for (let pos = buffer.length - 22; pos >= minPos; pos -= 1) {
    if (buffer.readUInt32LE(pos) === 0x06054b50) { eocd = pos; break; }
  }
  if (eocd === -1) throw cause;
  const total = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  const entries = [];
  let totalBytes = 0;
  for (let i = 0; i < total; i += 1) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error('Central directory do zip inválido');
    }
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const uncompressedSize = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);
    totalBytes += uncompressedSize;
    checkEntryLimits(entries.length, uncompressedSize, totalBytes);
    if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new Error('Header local do zip inválido');
    }
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buffer.length) throw new Error('Zip truncado');
    entries.push({
      name,
      content: inflateEntry(buffer, name, method, buffer.subarray(dataStart, dataEnd), uncompressedSize)
    });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  if (!entries.length) throw cause;
  return entries;
}

function extractLocalEntries(buffer) {
  const entries = [];
  let offset = 0;
  let totalBytes = 0;
  while (offset + 30 <= buffer.length) {
    const signature = buffer.readUInt32LE(offset);
    if (signature !== 0x04034b50) break; // fim das entradas locais (central directory etc.)
    const flags = buffer.readUInt16LE(offset + 6);
    const method = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const uncompressedSize = buffer.readUInt32LE(offset + 22);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buffer.length) throw new Error('Zip truncado');
    if (flags & 0x08) throw new Error('Zip com data descriptor: usar central directory');
    totalBytes += uncompressedSize;
    checkEntryLimits(entries.length, uncompressedSize, totalBytes);

    const name = buffer.toString('utf8', nameStart, nameStart + nameLength);
    const content = inflateEntry(
      buffer, name, method, buffer.subarray(dataStart, dataEnd), uncompressedSize
    );
    entries.push({ name, content });
    offset = dataEnd;
  }
  if (!entries.length) throw new Error('Nenhuma entrada local encontrada no zip');
  return entries;
}

// --- USFM ---------------------------------------------------------------
// Extrai, por capítulo, só a estrutura editorial:
//   headings:  [{ verse, level, title, parallels }] — verse é o próximo
//              versículo após o título; parallels é o texto do \r
//              seguinte ao título, ou null quando não há.
//   redLetter: [{ verse, text, ratio }] — trechos \wj...\wj* por versículo,
//              texto limpo de marcadores. Trechos separados no mesmo
//              versículo viram entradas separadas (o front casa cada
//              trecho com o texto exibido; juntar quebraria o casamento).
// Marcador ausente na fonte = dado ausente na resposta, nunca inventado.

const PARAGRAPH_MARKERS = new Set([
  'p', 'm', 'po', 'pr', 'cls', 'pmo', 'pm', 'pmc', 'pmr', 'pi', 'pi1', 'pi2', 'pi3',
  'mi', 'nb', 'pc', 'ph', 'ph1', 'ph2', 'ph3', 'b', 'q', 'q1', 'q2', 'q3', 'q4',
  'qr', 'qc', 'qa', 'qm', 'qm1', 'qm2', 'qac', 'li', 'li1', 'li2', 'li3', 'li4',
  'lf', 'lim', 'lim1', 'lim2', 'sp', 'd', 'sd', 'sd1', 'sd2', 'sd3', 'sd4',
  'mt', 'mt1', 'mt2', 'mt3', 'mt4', 'mte', 'mte1', 'mte2', 'ms', 'ms1', 'ms2', 'ms3',
  'mr', 'h', 'toc1', 'toc2', 'toc3', 'cl', 'cp', 'cd', 'ie', 'iex', 'i', 'ip', 'im',
  'ipi', 'imi', 'ipq', 'imq', 'ipr', 'iq', 'iq1', 'iq2', 'iq3', 'ib', 'ili', 'ili1',
  'ili2', 'iot', 'io', 'io1', 'io2', 'io3', 'io4', 'ior', 'is', 'is1', 'is2', 'imx'
]);
// Notas de rodapé, referências cruzadas e figuras: conteúdo fora da estrutura.
const SKIP_MARKERS = new Set(['f', 'fe', 'ef', 'x', 'ex', 'fig']);
// Marcadores de caractere com atributo após '|': fica só o texto antes dele.
const ATTRIBUTE_MARKERS = new Set(['w', 'rb', 'xt', 'jmp', 'pro', 'wg', 'wh', 'wa']);

function cleanText(text) {
  return String(text || '')
    .replace(/~/g, ' ') // espaço inseparável do USFM
    .replace(/\/\//g, '') // quebra de linha discricionária
    .replace(/\s+/g, ' ')
    .replace(/ ([,.;:!?%\)\]])/g, '$1') // marcador removido não deixa espaço antes da pontuação
    .replace(/([\(\[]) /g, '$1')
    .trim();
}

// A Tradução para Tradutores traz cada título em dois \s1: a
// referência do trecho ("Mateus 27.1–2") e o tema ("TEMA: ...").
// Só o tema é título de leitura; a referência é descartada e o
// prefixo sai (adaptação sob CC BY-SA, indicada na atribuição).
function cleanHeadingTitle(text) {
  const clean = String(text || '').trim();
  if (!clean) return null;
  if (/^\S+\s+\d+[.:]\d+(\s*[–-]\s*\d+)?$/.test(clean)) return null;
  return clean
    .replace(/^TEMA:\s*/i, '')
    .replace(/^\S+\s+\d+[.:]\d+(\s*[–-]\s*\d+)?\s+/, '')
    .trim() || null;
}

function parseUsfmBook(usfm) {
  const chapters = new Map(); // chapter -> { headings: [], redLetter: [] }
  let code = null;
  let chapter = null;
  let verse = null;
  let pendingHeadings = []; // títulos aguardando o próximo versículo
  let capture = null; // { kind: 'heading'|'parallels', level?, parts: [] }
  let inWj = false;
  let wjParts = [];
  let verseChars = 0; // posição aproximada dentro do versículo (BPM)
  let wjStartChars = 0;
  const verseLengths = new Map(); // "cap:ver" -> chars do versículo
  let skipMarker = null; // dentro de \f...\f* etc.
  let lastMarker = null;
  let pendingNumber = null; // \id/\c/\v aguardando o token seguinte

  const chapterEntry = () => {
    if (chapter === null) return null;
    if (!chapters.has(chapter)) chapters.set(chapter, { headings: [], redLetter: [] });
    return chapters.get(chapter);
  };

  const flushWj = () => {
    const text = cleanText(wjParts.join(' '));
    wjParts = [];
    if (text && verse !== null) {
      const entry = chapterEntry();
      if (entry) entry.redLetter.push({ verse, text, startChars: wjStartChars, chapter });
    }
  };

  const finishCapture = () => {
    if (!capture) return;
    const text = cleanText(capture.parts.join(' '));
    const title = capture.kind === 'heading' ? cleanHeadingTitle(text) : null;
    if (title) {
      pendingHeadings.push({ level: capture.level, title, parallels: null });
    } else if (capture.kind === 'parallels' && text) {
      const last = pendingHeadings[pendingHeadings.length - 1];
      if (last && last.parallels === null) last.parallels = text;
    }
    capture = null;
  };

  const addText = (raw) => {
    if (skipMarker) return;
    let text = raw;
    if (lastMarker && ATTRIBUTE_MARKERS.has(lastMarker)) {
      const pipe = text.indexOf('|');
      if (pipe !== -1) text = text.slice(0, pipe);
    }
    if (capture) capture.parts.push(text);
    else {
      if (verse !== null && chapter !== null) {
        verseChars += text.length;
        verseLengths.set(`${chapter}:${verse}`, verseChars);
      }
      if (inWj && verse !== null) wjParts.push(text);
    }
  };

  // Tokeniza em marcadores (\s1, \wj, \wj*...) e o texto entre eles.
  const markerPattern = /\\(\+?)([a-zA-Z][a-zA-Z0-9]*)(\*)?/g;
  let cursor = 0;
  let match;
  const source = String(usfm || '');
  while ((match = markerPattern.exec(source)) !== null) {
    const before = source.slice(cursor, match.index);
    cursor = markerPattern.lastIndex;
    const name = match[2].toLowerCase();
    const closing = match[3] === '*';

    // Texto antes do marcador pertence ao estado anterior; os marcadores
    // \id/\c/\v consomem o primeiro token do texto SEGUINTE, tratado
    // abaixo via pendingNumber, então aqui o texto é comum.
    if (pendingNumber) {
      const tokenMatch = before.match(/^\s*([A-Za-z0-9]+(?:-[0-9]+)?)\s?/);
      const token = tokenMatch ? tokenMatch[1] : '';
      const rest = tokenMatch ? before.slice(tokenMatch[0].length) : before;
      applyNumberMarker(pendingNumber, token);
      pendingNumber = null;
      addText(rest);
    } else {
      addText(before);
    }

    if (skipMarker) {
      if (closing && name === skipMarker) skipMarker = null;
      lastMarker = name;
      continue;
    }
    if (!closing && SKIP_MARKERS.has(name)) {
      skipMarker = name;
      lastMarker = name;
      continue;
    }

    if (name === 'id' && !closing) {
      pendingNumber = 'id';
    } else if (name === 'c' && !closing) {
      finishCapture();
      if (inWj) flushWj();
      pendingNumber = 'c';
      verse = null;
    } else if (name === 'v' && !closing) {
      finishCapture();
      if (inWj) flushWj(); // trecho fecha no versículo anterior
      pendingNumber = 'v';
    } else if (/^s[1-4]?$/.test(name) && !closing) {
      finishCapture();
      capture = { kind: 'heading', level: name === 's' ? 1 : Number(name[1]), parts: [] };
    } else if (name === 'r' && !closing) {
      finishCapture();
      capture = { kind: 'parallels', parts: [] };
    } else if (name === 'wj') {
      if (closing) {
        flushWj();
        inWj = false;
      } else {
        if (inWj) flushWj();
        inWj = true;
        wjStartChars = verseChars;
      }
    } else if (PARAGRAPH_MARKERS.has(name) && !closing) {
      finishCapture();
      if (inWj) wjParts.push(' '); // quebra de parágrafo dentro da fala
    }
    // Demais marcadores (caractere inline, fechamentos) só são removidos;
    // o texto entre eles continua valendo para título/\wj.
    lastMarker = name;
  }
  const tail = source.slice(cursor);
  if (pendingNumber) {
    const tokenMatch = tail.match(/^\s*([A-Za-z0-9]+(?:-[0-9]+)?)\s?/);
    applyNumberMarker(pendingNumber, tokenMatch ? tokenMatch[1] : '');
    pendingNumber = null;
    addText(tokenMatch ? tail.slice(tokenMatch[0].length) : tail);
  } else {
    addText(tail);
  }
  finishCapture();
  if (inWj) flushWj();
  // ratio = onde a fala começa dentro do versículo da BPM (0..1).
  // É o que separa a fala de Jesus da do interlocutor quando a
  // tradução exibida difere e o casamento textual é ambíguo.
  for (const entry of chapters.values()) {
    for (const span of entry.redLetter) {
      const total = verseLengths.get(`${span.chapter}:${span.verse}`) || 0;
      span.ratio = total > 0 ? Math.min(1, span.startChars / total) : null;
      delete span.startChars;
      delete span.chapter;
    }
  }
  // Título sem versículo seguinte (fim do livro) é descartado: sem
  // posição na leitura, exibi-lo seria chute.

  return code ? { code, chapters } : null;

  // \id MAT | \c 1 | \v 16 (ou ponte \v 16-17: vale o primeiro número)
  function applyNumberMarker(kind, token) {
    if (kind === 'id') {
      code = token.toUpperCase() || null;
    } else if (kind === 'c') {
      const num = Number(token);
      chapter = Number.isInteger(num) && num >= 1 ? num : null;
      chapterEntry();
    } else if (kind === 'v') {
      const num = Number(String(token).split('-')[0]);
      verse = Number.isInteger(num) && num >= 1 ? num : null;
      verseChars = 0;
      if (verse !== null && chapter !== null && pendingHeadings.length) {
        const entry = chapterEntry();
        for (const heading of pendingHeadings) {
          entry.headings.push({ verse, ...heading });
        }
        pendingHeadings = [];
      }
    }
  }
}

// Zip inteiro -> Map<slug, Map<chapter, {headings, redLetter}>>.
// Livro fora do catálogo de 66 (front matter, deuterocanônicos) é
// ignorado; duplicado mantém o primeiro.
function parseUsfmZip(buffer) {
  const index = new Map();
  for (const entry of extractZipEntries(buffer)) {
    if (!entry.content || !/\.(usfm|sfm)$/i.test(entry.name)) continue;
    const parsed = parseUsfmBook(entry.content.toString('utf8'));
    if (!parsed) continue;
    const book = bookByUsfm.get(parsed.code);
    if (!book || index.has(book.slug)) continue;
    index.set(book.slug, parsed.chapters);
  }
  if (!index.size) throw new Error('Nenhum livro USFM reconhecido no zip');
  return index;
}

async function fetchZipIndex(url) {
  const response = await fetchWithTimeout(url);
  if (!response.ok) throw new Error(`eBible.org respondeu ${response.status} para ${url}`);
  const declared = Number(response.headers?.get?.('content-length'));
  if (Number.isFinite(declared) && declared > MAX_ZIP_BYTES) {
    throw new Error(`Zip da estrutura de leitura excede ${MAX_ZIP_BYTES} bytes`);
  }
  return parseUsfmZip(Buffer.from(await response.arrayBuffer()));
}

// Junta títulos (Tradução para Tradutores, NT) e vermelho (Bíblia
// Portuguesa Mundial) num índice só. Uma fonte fora do ar não derruba
// a outra: o capítulo mostra o que houver, sem inventar o resto.
function mergeStructureIndexes(headingsIndex, redIndex) {
  const merged = new Map();
  const slugs = new Set([
    ...(headingsIndex ? headingsIndex.keys() : []),
    ...(redIndex ? redIndex.keys() : [])
  ]);
  for (const slug of slugs) {
    const chapters = new Map();
    const chapterNums = new Set([
      ...(headingsIndex?.get(slug)?.keys() || []),
      ...(redIndex?.get(slug)?.keys() || [])
    ]);
    for (const chapter of chapterNums) {
      chapters.set(chapter, {
        headings: headingsIndex?.get(slug)?.get(chapter)?.headings || [],
        redLetter: redIndex?.get(slug)?.get(chapter)?.redLetter || []
      });
    }
    merged.set(slug, chapters);
  }
  return merged;
}

async function loadIndex(now = Date.now()) {
  if (indexCache && now - indexCache.at < CACHE_TTL_MS) return indexCache.index;
  if (!indexPromise) {
    indexPromise = (async () => {
      const [headings, red] = await Promise.allSettled([
        fetchZipIndex(READING_STRUCTURE_URL),
        fetchZipIndex(RED_LETTER_URL)
      ]);
      if (headings.status === 'rejected') {
        console.warn('⚠️ Títulos de seção indisponíveis:', headings.reason.message);
      }
      if (red.status === 'rejected') {
        console.warn('⚠️ Palavras de Jesus indisponíveis:', red.reason.message);
      }
      if (headings.status === 'rejected' && red.status === 'rejected') {
        throw headings.reason;
      }
      const index = mergeStructureIndexes(
        headings.status === 'fulfilled' ? headings.value : null,
        red.status === 'fulfilled' ? red.value : null
      );
      indexCache = { at: Date.now(), index };
      return index;
    })().finally(() => { indexPromise = null; });
  }
  try {
    return await indexPromise;
  } catch (err) {
    if (indexCache) return indexCache.index; // cache velho vale mais que erro
    throw err;
  }
}

// null = livro/capítulo inválido (rota responde 400). Capítulo válido
// mas ausente na fonte, ou fonte fora do ar sem cache, é
// 'unavailable' — diferente de capítulo presente sem título nenhum,
// que é 'ok' com listas vazias.
async function getReadingStructure(bookSlug, chapter) {
  const book = bookBySlug(bookSlug);
  const chapterNum = Number(chapter);
  if (!book || !Number.isInteger(chapterNum) || chapterNum < 1 || chapterNum > book.chapters) {
    return null;
  }
  const base = {
    bookId: book.slug,
    chapter: chapterNum,
    attribution: READING_STRUCTURE_ATTRIBUTION
  };
  try {
    const index = await loadIndex();
    const entry = index.get(book.slug)?.get(chapterNum)
      || { headings: [], redLetter: [] };
    const headings = await Promise.all(entry.headings.map(async (heading) => {
      if (heading.parallels) return heading;
      const refs = await getCrossReferenceRefs(book.slug, chapterNum, heading.verse)
        .catch(() => []);
      const top = refs.slice(0, 3).map((ref) => ref.reference);
      return {
        ...heading,
        parallels: top.length ? `Referências relacionadas: ${top.join('; ')}` : null
      };
    }));
    return { ...base, status: 'ok', headings, redLetter: entry.redLetter };
  } catch (err) {
    console.warn('⚠️ Estrutura de leitura indisponível:', err.message);
    return { ...base, status: 'unavailable', headings: [], redLetter: [] };
  }
}

function clearReadingStructureCaches() {
  indexCache = null;
  indexPromise = null;
}

module.exports = {
  READING_STRUCTURE_URL,
  RED_LETTER_URL,
  cleanHeadingTitle,
  mergeStructureIndexes,
  READING_STRUCTURE_ATTRIBUTION,
  extractZipEntries,
  parseUsfmBook,
  parseUsfmZip,
  getReadingStructure,
  clearReadingStructureCaches
};
