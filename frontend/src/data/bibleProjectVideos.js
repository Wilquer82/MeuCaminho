// Vídeos do canal oficial BibleProject - Português (@BibleProject-Português)
// no YouTube, conferidos em 11/12/2026. Reproduzidos DENTRO do app pelo
// player incorporado oficial do YouTube (iframe youtube-nocookie, modo de
// privacidade aprimorada) — nada é baixado nem re-hospedado. Se um vídeo
// deixar de permitir incorporação, o player mostra o aviso do próprio
// YouTube dentro da janelinha; não há link de saída como caminho principal.
export const bibleProjectVideos = [
  { videoId: 'syzvUKr4f44', title: 'Gênesis 1-11 || Bible Project Português ||', book: 'genesis', fromChapter: 1, toChapter: 11 },
  { videoId: 'VaZdOfekgo8', title: 'Gênesis 12-50 || Bible Project Português ||', book: 'genesis', fromChapter: 12, toChapter: 50 },
  { videoId: 'fOPF8khGeII', title: 'Salmos || Bible Project Português ||', book: 'psalms', fromChapter: 1, toChapter: 150 },
  { videoId: 'tAWKUvWe5JI', title: 'Isaías 40-66 || Bible Project Português ||', book: 'isaiah', fromChapter: 40, toChapter: 66 },
  { videoId: 'VskOdIySJQI', title: 'Mateus 1-13 || Bible Project Português ||', book: 'matthew', fromChapter: 1, toChapter: 13 },
  { videoId: 'x2Q23ddS1TM', title: 'João 1-12 || Bible Project Brasil ||', book: 'john', fromChapter: 1, toChapter: 12 },
  { videoId: 'bKIiCTvr8CA', title: 'João 13-21 || Bible Project Português ||', book: 'john', fromChapter: 13, toChapter: 21 },
  { videoId: 'w5rkwQb3cFM', title: 'Romanos 5-16 || Bible Project Português ||', book: 'romans', fromChapter: 5, toChapter: 16 },
  { videoId: 'OtJkruVf4b0', title: 'Filipenses || Bible Project Português ||', book: 'philippians', fromChapter: 1, toChapter: 4 },
  { videoId: 'yt4uHfHfixY', title: 'Hebreus || Bible Project Português ||', book: 'hebrews', fromChapter: 1, toChapter: 13 }
];

// Estudo do Review -> vídeo do livro correspondente.
export const reviewVideoByStudy = {
  'salmo-23': 'fOPF8khGeII',
  'joao-3-16': 'x2Q23ddS1TM',
  'genesis-1-1-5': 'syzvUKr4f44',
  'romanos-8-28': 'w5rkwQb3cFM',
  'isaias-40-31': 'tAWKUvWe5JI',
  'mateus-5-3-10': 'VskOdIySJQI',
  'filipenses-4-6-7': 'OtJkruVf4b0',
  'hebreus-11-1': 'yt4uHfHfixY'
};

export function findVideoForReading(bookId, chapter) {
  if (!bookId) return null;
  const ch = Number(chapter) || 1;
  return bibleProjectVideos.find(
    (video) => video.book === bookId && ch >= video.fromChapter && ch <= video.toChapter
  ) || null;
}

export function findVideoById(videoId) {
  return bibleProjectVideos.find((video) => video.videoId === videoId) || null;
}

export function embedUrl(videoId) {
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&playsinline=1`;
}
