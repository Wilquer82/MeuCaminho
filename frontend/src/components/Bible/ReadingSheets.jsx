import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../UI/Icon';
import { HIGHLIGHT_COLORS, annotationTabCounts, canonicalTranslationName } from '../../utils/readingExperience';

export function ReadingSheet({ open, title, subtitle, onClose, children }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const previouslyFocused = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    previouslyFocused.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      previouslyFocused.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="reading-sheet-backdrop" onClick={onClose}>
      <section
        ref={dialogRef}
        className="reading-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="reading-sheet-header">
          <div>
            <h2 style={{ fontSize: 19, margin: 0 }}>{title}</h2>
            {subtitle && <p style={{ color: 'var(--muted)', fontSize: 13, margin: '4px 0 0' }}>{subtitle}</p>}
          </div>
          <button
            ref={closeRef}
            type="button"
            className="reading-tool-button"
            onClick={onClose}
            aria-label={`Fechar ${title}`}
            style={{ minWidth: 44, justifyContent: 'center', padding: 8 }}
          >
            <Icon name="x" size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>,
    document.body
  );
}

function ChoiceRow({ label, children }) {
  return (
    <div style={{ display: 'grid', gap: 8, marginBottom: 18 }}>
      <strong style={{ fontSize: 13 }}>{label}</strong>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{children}</div>
    </div>
  );
}

export function ReadingSettingsSheet({ open, prefs, onChange, onClose }) {
  const update = (patch) => onChange({ ...prefs, ...patch });
  return (
    <ReadingSheet open={open} title="Ajustes de leitura" subtitle="Salvos neste aparelho e na sua conta quando houver conexão." onClose={onClose}>
      <ChoiceRow label={`Tamanho da fonte · ${prefs.fontSize}px`}>
        <button type="button" className="reading-tool-button" onClick={() => update({ fontSize: prefs.fontSize - 1 })} aria-label="Diminuir fonte">A−</button>
        <input
          type="range" min="15" max="26" step="1" value={prefs.fontSize}
          onChange={(event) => update({ fontSize: Number(event.target.value) })}
          aria-label="Tamanho da fonte" style={{ flex: 1, minWidth: 140 }}
        />
        <button type="button" className="reading-tool-button" onClick={() => update({ fontSize: prefs.fontSize + 1 })} aria-label="Aumentar fonte">A+</button>
      </ChoiceRow>
      <ChoiceRow label="Espaçamento entre linhas">
        {[1.55, 1.75, 1.95].map((value) => (
          <button key={value} type="button" className="reading-tool-button" aria-pressed={prefs.lineHeight === value} onClick={() => update({ lineHeight: value })}>
            {value === 1.55 ? 'Compacto' : value === 1.75 ? 'Confortável' : 'Amplo'}
          </button>
        ))}
      </ChoiceRow>
      <ChoiceRow label="Fonte">
        <button type="button" className="reading-tool-button" aria-pressed={prefs.fontFamily === 'serif'} onClick={() => update({ fontFamily: 'serif' })} style={{ fontFamily: 'Georgia, serif' }}>Serifada</button>
        <button type="button" className="reading-tool-button" aria-pressed={prefs.fontFamily === 'sans'} onClick={() => update({ fontFamily: 'sans' })}>Sem serifa</button>
      </ChoiceRow>
      <ChoiceRow label="Tema da leitura">
        {[
          ['auto', 'Do app'], ['light', 'Claro'], ['sepia', 'Sépia'], ['dark', 'Escuro']
        ].map(([value, label]) => (
          <button key={value} type="button" className="reading-tool-button" aria-pressed={prefs.theme === value} onClick={() => update({ theme: value })}>
            {label}
          </button>
        ))}
      </ChoiceRow>
      <div
        className="reading-surface"
        data-reading-theme={prefs.theme === 'auto' ? undefined : prefs.theme}
        style={{ padding: 16 }}
        aria-label="Prévia da leitura"
      >
        <p style={{
          margin: 0,
          fontFamily: prefs.fontFamily === 'serif' ? 'Georgia, serif' : "'IBM Plex Sans', sans-serif",
          fontSize: prefs.fontSize,
          lineHeight: prefs.lineHeight
        }}>
          <span className="reading-verse-number">1&nbsp;</span>
          No princípio criou Deus os céus e a terra.
        </p>
      </div>
    </ReadingSheet>
  );
}

export function BookChapterSheet({ open, books, bookId, chapter, onSelect, onClose }) {
  const [tab, setTab] = useState('books');
  const [query, setQuery] = useState('');
  const [draftBookId, setDraftBookId] = useState(bookId);
  useEffect(() => {
    if (open) { setDraftBookId(bookId); setTab('chapters'); setQuery(''); }
  }, [open, bookId]);
  const draftBook = books.find((book) => book.id === draftBookId) || books[0];
  const filtered = useMemo(() => {
    const wanted = query.trim().toLowerCase();
    return wanted ? books.filter((book) => book.name.toLowerCase().includes(wanted)) : books;
  }, [books, query]);
  return (
    <ReadingSheet open={open} title="Livro e capítulo" subtitle={draftBook ? `${draftBook.name} · ${draftBook.chapters} capítulos` : ''} onClose={onClose}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }} role="tablist" aria-label="Escolher livro ou capítulo">
        <button type="button" className="reading-tool-button" aria-pressed={tab === 'books'} onClick={() => setTab('books')}>Livros</button>
        <button type="button" className="reading-tool-button" aria-pressed={tab === 'chapters'} onClick={() => setTab('chapters')}>Capítulos</button>
      </div>
      {tab === 'books' ? (
        <>
          <input
            value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar livro" aria-label="Buscar livro"
            style={{ width: '100%', padding: '12px 14px', border: '1px solid var(--border)', borderRadius: 12, background: 'var(--card)', marginBottom: 12 }}
          />
          <div className="book-picker-grid">
            {filtered.map((book) => (
              <button
                key={book.id} type="button" className="reading-tool-button"
                aria-pressed={book.id === draftBookId}
                onClick={() => { setDraftBookId(book.id); setTab('chapters'); }}
                style={{ justifyContent: 'space-between', borderRadius: 12 }}
              >
                <span>{book.name}</span><span aria-hidden="true">{book.chapters}</span>
              </button>
            ))}
          </div>
          {filtered.length === 0 && <p style={{ color: 'var(--muted)' }}>Nenhum livro com esse nome.</p>}
        </>
      ) : draftBook && (
        <div className="chapter-picker-grid">
          {Array.from({ length: draftBook.chapters }, (_, index) => index + 1).map((value) => (
            <button
              key={value} type="button" className="reading-tool-button"
              aria-pressed={draftBook.id === bookId && value === chapter}
              aria-label={`${draftBook.name}, capítulo ${value}`}
              onClick={() => { onSelect(draftBook.id, value); onClose(); }}
              style={{ justifyContent: 'center', borderRadius: 12 }}
            >
              {value}
            </button>
          ))}
        </div>
      )}
    </ReadingSheet>
  );
}

export function NoteSheet({ open, reference, initialText, onSave, onDelete, onClose }) {
  const [text, setText] = useState('');
  useEffect(() => { if (open) setText(initialText || ''); }, [open, initialText]);
  return (
    <ReadingSheet open={open} title="Nota" subtitle={reference} onClose={onClose}>
      <label style={{ display: 'grid', gap: 8, fontSize: 13, fontWeight: 800 }}>
        Sua nota
        <textarea
          value={text} onChange={(event) => setText(event.target.value)} rows={7} maxLength={2000}
          placeholder="Escreva o que Deus falou com você neste texto..."
          style={{ width: '100%', padding: 14, border: '1px solid var(--border)', borderRadius: 14, background: 'var(--card)', lineHeight: 1.6, resize: 'vertical' }}
        />
      </label>
      <p style={{ color: 'var(--muted)', fontSize: 12 }}>{text.length}/2000 · salva na conta; offline, sincroniza depois.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="reading-tool-button" disabled={!text.trim()} onClick={() => onSave(text.trim())} style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderColor: 'var(--accent)' }}>
          <Icon name="check" size={18} /> Salvar nota
        </button>
        {initialText && (
          <button type="button" className="reading-tool-button" onClick={onDelete} style={{ color: 'var(--danger)' }}>
            <Icon name="trash" size={18} /> Excluir nota
          </button>
        )}
      </div>
    </ReadingSheet>
  );
}

export function CompareSheet({ open, reference, items, loading, error, onClose }) {
  return (
    <ReadingSheet open={open} title="Comparar traduções" subtitle={reference} onClose={onClose}>
      {loading && (
        <div role="status" aria-label="Carregando traduções" style={{ display: 'grid', gap: 10 }}>
          {[0, 1].map((item) => <div key={item} className="skeleton" style={{ minHeight: 120 }} />)}
        </div>
      )}
      {error && <p role="alert" style={{ color: 'var(--muted)', lineHeight: 1.6 }}>{error}</p>}
      {!loading && (
        <div className="compare-grid">
          {items.map((item) => (
            <article key={item.translation} style={{ border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
              <h3 style={{ fontSize: 14, margin: '0 0 10px' }}>{canonicalTranslationName(item.translation, item.translationName)}</h3>
              {item.verses?.length ? item.verses.map((verse) => (
                <p key={verse.verse} style={{ fontFamily: 'Georgia, serif', lineHeight: 1.7, margin: '0 0 8px' }}>
                  <span className="reading-verse-number">{verse.verse}&nbsp;</span>{verse.text}
                </p>
              )) : <p style={{ color: 'var(--muted)', lineHeight: 1.6 }}>Texto indisponível nesta tradução agora.</p>}
            </article>
          ))}
        </div>
      )}
      <p style={{ color: 'var(--muted)', fontSize: 12, lineHeight: 1.6 }}>
        Só traduções do catálogo atual do MeuCaminho, rotuladas pela tradução realmente servida pela fonte.
      </p>
    </ReadingSheet>
  );
}

export function AnnotationsSheet({ open, favorites, annotations, onOpen, onRemoveFavorite, onDeleteAnnotation, onClose }) {
  const [tab, setTab] = useState('all');
  const highlights = annotations.filter((item) => item.color);
  const notes = annotations.filter((item) => item.note);
  const counts = annotationTabCounts(favorites, annotations);
  const colorOf = (id) => HIGHLIGHT_COLORS.find((color) => color.id === id);
  return (
    <ReadingSheet open={open} title="Meus destaques e notas" subtitle="Toque num item para abrir a passagem." onClose={onClose}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {[
          ['all', `Tudo (${counts.all})`],
          ['favorites', `Favoritos (${counts.favorites})`],
          ['highlights', `Destaques (${counts.highlights})`],
          ['notes', `Notas (${counts.notes})`]
        ].map(([value, label]) => (
          <button key={value} type="button" className="reading-tool-button" aria-pressed={tab === value} onClick={() => setTab(value)}>{label}</button>
        ))}
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        {(tab === 'all' || tab === 'favorites') && favorites.map((fav) => (
          <article key={fav.key} style={{ border: '1px solid var(--border)', borderRadius: 14, padding: 14 }}>
            <button type="button" onClick={() => { onOpen(fav); onClose(); }} style={{ border: 0, background: 'transparent', color: 'var(--text)', textAlign: 'left', width: '100%', padding: 0 }}>
              <strong>★ {fav.bookName} {fav.chapter}:{fav.verse}</strong>
              <span style={{ display: 'block', lineHeight: 1.6, marginTop: 5 }}>{fav.text}</span>
            </button>
            <button type="button" className="reading-tool-button" onClick={() => onRemoveFavorite(fav)} style={{ color: 'var(--danger)', marginTop: 8 }}>Remover favorito</button>
          </article>
        ))}
        {(tab === 'all' || tab === 'highlights') && highlights.map((item) => (
          <article key={item.id || `${item.bookId}-${item.chapter}-${item.verseStart}`} style={{ border: '1px solid var(--border)', borderRadius: 14, padding: 14 }}>
            <button type="button" onClick={() => { onOpen(item); onClose(); }} style={{ border: 0, background: 'transparent', color: 'var(--text)', textAlign: 'left', width: '100%', padding: 0 }}>
              <strong>{item.bookName} {item.chapter}:{item.verseStart}{item.verseEnd > item.verseStart ? `-${item.verseEnd}` : ''}</strong>
              <span style={{ display: 'block', lineHeight: 1.6, marginTop: 5, background: colorOf(item.color)?.background, borderRadius: 6, padding: '2px 5px' }}>{item.text}</span>
              {item.pending && <span style={{ display: 'block', color: 'var(--muted)', fontSize: 12, marginTop: 5 }}>Salvo neste aparelho · sincroniza depois</span>}
            </button>
            <button type="button" className="reading-tool-button" onClick={() => onDeleteAnnotation(item, 'highlight')} style={{ color: 'var(--danger)', marginTop: 8 }}>Remover destaque</button>
          </article>
        ))}
        {(tab === 'all' || tab === 'notes') && notes.map((item) => (
          <article key={item.id || `${item.bookId}-${item.chapter}-${item.verseStart}-note`} style={{ border: '1px solid var(--border)', borderRadius: 14, padding: 14 }}>
            <button type="button" onClick={() => { onOpen(item); onClose(); }} style={{ border: 0, background: 'transparent', color: 'var(--text)', textAlign: 'left', width: '100%', padding: 0 }}>
              <strong>{item.bookName} {item.chapter}:{item.verseStart}{item.verseEnd > item.verseStart ? `-${item.verseEnd}` : ''}</strong>
              <span style={{ display: 'block', lineHeight: 1.6, marginTop: 5 }}>{item.text}</span>
              {item.note && <span style={{ display: 'block', color: 'var(--muted)', lineHeight: 1.6, marginTop: 6 }}>{item.note}</span>}
              {item.pending && <span style={{ display: 'block', color: 'var(--muted)', fontSize: 12, marginTop: 5 }}>Salva neste aparelho · sincroniza depois</span>}
            </button>
            <button type="button" className="reading-tool-button" onClick={() => onDeleteAnnotation(item, 'note')} style={{ color: 'var(--danger)', marginTop: 8 }}>Excluir nota</button>
          </article>
        ))}
        {favorites.length + annotations.length === 0 && (
          <p style={{ color: 'var(--muted)', lineHeight: 1.6 }}>Toque num versículo para destacar, favoritar ou escrever uma nota.</p>
        )}
      </div>
    </ReadingSheet>
  );
}
