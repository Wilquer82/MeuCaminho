// Estrutura de leitura visual: títulos de seção, referências paralelas
// e palavras de Jesus (vermelho), como nos apps de referência.
//
// As fontes atuais do texto não trazem esses dados (verificado em
// 20/12/2026): a Midvash ONBV devolve só verses[] em texto puro e a
// bible-api.com ARC 1911 também. A fonte licenciada é o USFM da própria
// ONBV publicado no eBible.org (Biblica Open Nova Bíblia Viva,
// CC BY-SA 4.0, atribuição obrigatória exibida na tela). O USFM padrão
// traz \s1/\s2 (título de seção), \r (referências paralelas) e
// \wj...\wj* (palavras de Jesus); é só essa estrutura editorial que
// esta rota serve — nenhum texto bíblico novo além dos trechos \wj da
// própria ONBV.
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

const READING_STRUCTURE_URL = 'https://ebible.org/Scriptures/poronbv_usfm.zip';
const READING_STRUCTURE_ATTRIBUTION =
  'Títulos de seção, referências paralelas e palavras de Jesus: ' +
  'Open Nova Bíblia Viva (ONBV), © Biblica, Inc., sob licença ' +
  'CC BY-SA 4.0, via eBible.org';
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
    if (flags & 0x08) throw new Error('Zip com data descriptor não suportado');
    if (uncompressedSize > MAX_FILE_BYTES) {
      throw new Error(`Arquivo do zip excede ${MAX_FILE_BYTES} bytes`);
    }
    totalBytes += uncompressedSize;
    if (totalBytes > MAX_TOTAL_BYTES) {
      throw new Error(`Zip descompactado excede ${MAX_TOTAL_BYTES} bytes`);
    }
    if (entries.length >= MAX_ENTRIES) throw new Error('Zip com entradas demais');

    const name = buffer.toString('utf8', nameStart, nameStart + nameLength);
    const compressed = buffer.subarray(dataStart, dataEnd);
    let content = null;
    if (!name.endsWith('/')) {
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
    }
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
//   redLetter: [{ verse, text }] — trechos \wj...\wj* por versículo,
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

function parseUsfmBook(usfm) {
  const chapters = new Map(); // chapter -> { headings: [], redLetter: [] }
  let code = null;
  let chapter = null;
  let verse = null;
  let pendingHeadings = []; // títulos aguardando o próximo versículo
  let capture = null; // { kind: 'heading'|'parallels', level?, parts: [] }
  let inWj = false;
  let wjParts = [];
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
      if (entry) entry.redLetter.push({ verse, text });
    }
  };

  const finishCapture = () => {
    if (!capture) return;
    const text = cleanText(capture.parts.join(' '));
    if (capture.kind === 'heading' && text) {
      pendingHeadings.push({ level: capture.level, title: text, parallels: null });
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
    else if (inWj && verse !== null) wjParts.push(text);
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

async function loadIndex(now = Date.now()) {
  if (indexCache && now - indexCache.at < CACHE_TTL_MS) return indexCache.index;
  if (!indexPromise) {
    indexPromise = (async () => {
      const response = await fetchWithTimeout(READING_STRUCTURE_URL);
      if (!response.ok) throw new Error(`eBible.org respondeu ${response.status}`);
      const declared = Number(response.headers?.get?.('content-length'));
      if (Number.isFinite(declared) && declared > MAX_ZIP_BYTES) {
        throw new Error(`Zip da estrutura de leitura excede ${MAX_ZIP_BYTES} bytes`);
      }
      const index = parseUsfmZip(Buffer.from(await response.arrayBuffer()));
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
    const entry = index.get(book.slug)?.get(chapterNum);
    if (!entry) return { ...base, status: 'unavailable', headings: [], redLetter: [] };
    return { ...base, status: 'ok', headings: entry.headings, redLetter: entry.redLetter };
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
  READING_STRUCTURE_ATTRIBUTION,
  extractZipEntries,
  parseUsfmBook,
  parseUsfmZip,
  getReadingStructure,
  clearReadingStructureCaches
};
