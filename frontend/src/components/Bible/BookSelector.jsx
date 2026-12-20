import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../UI/Icon';
import { canonicalTranslationName } from '../../utils/readingExperience';

// Seletor de livros em tela cheia, no padrão visual que Wilquer pediu
// (20/12/2026): lista simples em ordem bíblica com divisor VT/NT, livro
// atual em faixa destacada, grade de capítulos sobre a lista ao tocar num
// livro e "Recentes" no rodapé vindos do histórico real de leitura.
// Identidade própria do MeuCaminho; segue o tema de leitura escolhido.

const OLD_TESTAMENT = new Set([
  'genesis', 'exodus', 'leviticus', 'numbers', 'deuteronomy', 'joshua',
  'judges', 'ruth', '1samuel', '2samuel', '1kings', '2kings',
  '1chronicles', '2chronicles', 'ezra', 'nehemiah', 'esther', 'job',
  'psalms', 'proverbs', 'ecclesiastes', 'songofsolomon', 'isaiah',
  'jeremiah', 'lamentations', 'ezekiel', 'daniel', 'hosea', 'joel',
  'amos', 'obadiah', 'jonah', 'micah', 'nahum', 'habakkuk', 'zephaniah',
  'haggai', 'zechariah', 'malachi'
]);

function fold(value) {
  return String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export default function BookSelector({
  open, books, bookId, chapter, history, theme, onSelect, onOpenRecent, onClose
}) {
  const [query, setQuery] = useState('');
  const [chapterBookId, setChapterBookId] = useState(null);
  const listRef = useRef(null);
  const currentRef = useRef(null);
  const closeRef = useRef(null);
  const previouslyFocused = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    previouslyFocused.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    setQuery('');
    setChapterBookId(null);
    closeRef.current?.focus();
    // Abre já no livro atual, como na referência.
    requestAnimationFrame(() => {
      currentRef.current?.scrollIntoView({ block: 'center' });
    });
    const onKey = (event) => {
      if (event.key === 'Escape') {
        if (chapterBookId) setChapterBookId(null);
        else onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      previouslyFocused.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const filtered = useMemo(() => {
    const wanted = fold(query.trim());
    if (!wanted) return books;
    return books.filter((book) => fold(book.name).includes(wanted));
  }, [books, query]);

  const chapterBook = books.find((book) => book.id === chapterBookId) || null;
  const recents = (history || []).slice(0, 8);

  if (!open) return null;

  const renderBook = (book) => {
    const isCurrent = book.id === bookId;
    return (
      <button
        key={book.id}
        ref={isCurrent ? currentRef : undefined}
        type="button"
        className="book-selector-row"
        data-current={isCurrent ? 'true' : 'false'}
        aria-current={isCurrent ? 'true' : undefined}
        aria-label={`${book.name}, ${book.chapters} capítulos${isCurrent ? `, livro atual, capítulo ${chapter}` : ''}`}
        onClick={() => setChapterBookId(book.id)}
      >
        <span>{book.name}</span>
        {isCurrent && <span className="book-selector-row-chapter">{chapter}</span>}
      </button>
    );
  };

  const oldBooks = filtered.filter((book) => OLD_TESTAMENT.has(book.id));
  const newBooks = filtered.filter((book) => !OLD_TESTAMENT.has(book.id));

  return createPortal(
    <div
      className="book-selector reading-surface"
      data-reading-theme={theme === 'auto' ? undefined : theme}
      role="dialog"
      aria-modal="true"
      aria-label="Livros da Bíblia"
    >
      <header className="book-selector-header">
        <button
          ref={closeRef}
          type="button"
          className="reading-icon-button"
          onClick={onClose}
          aria-label="Voltar para a leitura"
        >
          <Icon name="chevronLeft" size={24} />
        </button>
        <h2>Livros</h2>
        <span className="book-selector-header-spacer" aria-hidden="true" />
      </header>

      <div className="book-selector-search">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar livro"
          aria-label="Buscar livro"
        />
      </div>

      <div className="book-selector-list" ref={listRef}>
        {oldBooks.length > 0 && (
          <>
            <p className="book-selector-divider">Antigo Testamento</p>
            {oldBooks.map(renderBook)}
          </>
        )}
        {newBooks.length > 0 && (
          <>
            <p className="book-selector-divider">Novo Testamento</p>
            {newBooks.map(renderBook)}
          </>
        )}
        {filtered.length === 0 && (
          <p className="book-selector-empty">Nenhum livro com esse nome.</p>
        )}
      </div>

      {recents.length > 0 && (
        <footer className="book-selector-recents">
          <p className="book-selector-recents-title">Recentes</p>
          <div className="book-selector-recents-row no-scrollbar">
            {recents.map((entry) => (
              <button
                key={entry.key || `${entry.translation}:${entry.bookId}:${entry.chapter}`}
                type="button"
                className="book-selector-recent-card"
                onClick={() => { onOpenRecent?.(entry); onClose?.(); }}
                aria-label={`Continuar em ${entry.bookName} ${entry.chapter}`}
              >
                <strong>{entry.bookName} {entry.chapter}</strong>
                <span>{canonicalTranslationName(entry.translation)}</span>
              </button>
            ))}
          </div>
        </footer>
      )}

      {chapterBook && (
        <div
          className="chapter-grid-backdrop"
          onClick={() => setChapterBookId(null)}
        >
          <section
            className="chapter-grid-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`Capítulos de ${chapterBook.name}`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="chapter-grid-header">
              <h3>{chapterBook.name}</h3>
              <button
                type="button"
                className="reading-icon-button"
                onClick={() => setChapterBookId(null)}
                aria-label="Fechar capítulos"
              >
                <Icon name="x" size={20} />
              </button>
            </div>
            <div className="chapter-grid">
              {Array.from({ length: chapterBook.chapters }, (_, index) => index + 1).map((value) => {
                const isCurrent = chapterBook.id === bookId && value === chapter;
                return (
                  <button
                    key={value}
                    type="button"
                    className="chapter-grid-button"
                    data-current={isCurrent ? 'true' : 'false'}
                    aria-current={isCurrent ? 'true' : undefined}
                    aria-label={`${chapterBook.name}, capítulo ${value}`}
                    onClick={() => { onSelect(chapterBook.id, value); onClose?.(); }}
                  >
                    {value}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>,
    document.body
  );
}
