import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  appendCompletedLessonId,
  completeLesson,
  getLessonErrorMessage,
  getLessonId
} from '../utils/lessonCompletion';
import LessonStudyModal from '../components/Home/LessonStudyModal';

const bookChapterMap = {
  psalms: 150,
  isaiah: 66,
  jeremiah: 52,
  ezekiel: 48,
  daniel: 12,
  genesis: 50,
  exodus: 40,
  leviticus: 27,
  numbers: 36,
  deuteronomy: 34,
  joshua: 24,
  judges: 21,
  ruth: 4,
  '1-samuel': 31,
  '2-samuel': 24,
  '1-kings': 22,
  '2-kings': 25,
  '1-chronicles': 29,
  '2-chronicles': 36,
  ezra: 10,
  nehemiah: 13,
  esther: 10,
  job: 42,
  proverbs: 31,
  ecclesiastes: 12,
  'song-of-solomon': 8,
  hosea: 14,
  joel: 3,
  amos: 9,
  obadiah: 1,
  jonah: 4,
  micah: 7,
  nahum: 3,
  habakkuk: 3,
  zephaniah: 3,
  haggai: 2,
  zechariah: 14,
  malachi: 4,
  matthew: 28,
  mark: 16,
  luke: 24,
  john: 21,
  acts: 28,
  romans: 16,
  '1-corinthians': 16,
  '2-corinthians': 13,
  galatians: 6,
  ephesians: 6,
  philippians: 4,
  colossians: 4,
  '1-thessalonians': 5,
  '2-thessalonians': 3,
  '1-timothy': 6,
  '2-timothy': 4,
  titus: 3,
  philemon: 1,
  hebrews: 13,
  james: 5,
  '1-peter': 5,
  '2-peter': 3,
  '1-john': 5,
  '2-john': 1,
  '3-john': 1,
  jude: 1,
  revelation: 22,
  lamentations: 5
};

const categoryBooks = {
  pentateuco: [
    { slug: 'genesis', label: 'Gênesis' },
    { slug: 'exodus', label: 'Êxodo' },
    { slug: 'leviticus', label: 'Levítico' },
    { slug: 'numbers', label: 'Números' },
    { slug: 'deuteronomy', label: 'Deuteronômio' }
  ],
  juizes: [
    { slug: 'joshua', label: 'Josué' },
    { slug: 'judges', label: 'Juízes' },
    { slug: 'ruth', label: 'Rute' },
    { slug: '1-samuel', label: '1 Samuel' },
    { slug: '2-samuel', label: '2 Samuel' },
    { slug: '1-kings', label: '1 Reis' },
    { slug: '2-kings', label: '2 Reis' },
    { slug: '1-chronicles', label: '1 Crônicas' },
    { slug: '2-chronicles', label: '2 Crônicas' },
    { slug: 'ezra', label: 'Esdras' },
    { slug: 'nehemiah', label: 'Neemias' },
    { slug: 'esther', label: 'Ester' }
  ],
  poeticos: [
    { slug: 'job', label: 'Jó' },
    { slug: 'psalms', label: 'Salmos' },
    { slug: 'proverbs', label: 'Provérbios' },
    { slug: 'ecclesiastes', label: 'Eclesiastes' },
    { slug: 'song-of-solomon', label: 'Cantares' }
  ],
  profetas: [
    { slug: 'isaiah', label: 'Isaías' },
    { slug: 'jeremiah', label: 'Jeremias' },
    { slug: 'lamentations', label: 'Lamentações' },
    { slug: 'ezekiel', label: 'Ezequiel' },
    { slug: 'daniel', label: 'Daniel' },
    { slug: 'hosea', label: 'Oséias' },
    { slug: 'joel', label: 'Joel' },
    { slug: 'amos', label: 'Amós' },
    { slug: 'obadiah', label: 'Obadias' },
    { slug: 'jonah', label: 'Jonas' },
    { slug: 'micah', label: 'Miqueias' },
    { slug: 'nahum', label: 'Naum' },
    { slug: 'habakkuk', label: 'Habacuque' },
    { slug: 'zephaniah', label: 'Sofonias' },
    { slug: 'haggai', label: 'Ageu' },
    { slug: 'zechariah', label: 'Zacarias' },
    { slug: 'malachi', label: 'Malaquias' }
  ],
  evangelhos: [
    { slug: 'matthew', label: 'Mateus' },
    { slug: 'mark', label: 'Marcos' },
    { slug: 'luke', label: 'Lucas' },
    { slug: 'john', label: 'João' }
  ],
  cartas: [
    { slug: 'acts', label: 'Atos' },
    { slug: 'romans', label: 'Romanos' },
    { slug: '1-corinthians', label: '1 Coríntios' },
    { slug: '2-corinthians', label: '2 Coríntios' },
    { slug: 'galatians', label: 'Gálatas' },
    { slug: 'ephesians', label: 'Efésios' },
    { slug: 'philippians', label: 'Filipenses' },
    { slug: 'colossians', label: 'Colossenses' },
    { slug: '1-thessalonians', label: '1 Tessalonicenses' },
    { slug: '2-thessalonians', label: '2 Tessalonicenses' },
    { slug: '1-timothy', label: '1 Timóteo' },
    { slug: '2-timothy', label: '2 Timóteo' },
    { slug: 'titus', label: 'Tito' },
    { slug: 'philemon', label: 'Filemon' },
    { slug: 'hebrews', label: 'Hebreus' },
    { slug: 'james', label: 'Tiago' },
    { slug: '1-peter', label: '1 Pedro' },
    { slug: '2-peter', label: '2 Pedro' },
    { slug: '1-john', label: '1 João' },
    { slug: '2-john', label: '2 João' },
    { slug: '3-john', label: '3 João' },
    { slug: 'jude', label: 'Judas' }
  ],
  apocalipse: [{ slug: 'revelation', label: 'Apocalipse' }],
  teologia: [{ slug: 'john', label: 'João' }]
};

const categories = [
  { id: 'pentateuco', name: 'Pentateuco', icon: '📜', color: 'var(--accent2-text)', progress: 65, books: 'Gênesis a Deuteronômio · 5 livros', booksList: categoryBooks.pentateuco },
  { id: 'juizes', name: 'Juízes & Reinado', icon: '⚔️', color: '#ba3b5b', progress: 30, books: 'Josué a 2 Crônicas · 9 livros', booksList: categoryBooks.juizes },
  { id: 'poeticos', name: 'Livros Poéticos', icon: '🎵', color: 'var(--premium-text)', progress: 85, books: 'Jó, Salmos, Provérbios, Eclesiastes, Cantares', booksList: categoryBooks.poeticos },
  { id: 'profetas', name: 'Profetas & Exílio', icon: '🔮', color: '#ba3b5b', progress: 20, books: 'Isaías a Malaquias · 17 livros', booksList: categoryBooks.profetas },
  { id: 'evangelhos', name: 'Evangelhos', icon: '✨', color: '#0f766e', progress: 45, books: 'Mateus, Marcos, Lucas, João', booksList: categoryBooks.evangelhos },
  { id: 'cartas', name: 'Cartas & Atos', icon: '✉️', color: '#9a3412', progress: 15, books: 'Atos, Romanos a Judas · 22 livros', booksList: categoryBooks.cartas },
  { id: 'apocalipse', name: 'Apocalipse', icon: '📖', color: '#7c3aed', progress: 0, books: 'Apocalipse · 1 livro', booksList: categoryBooks.apocalipse },
  { id: 'teologia', name: 'Teologia', icon: '🎓', color: 'var(--premium-text)', progress: 0, books: 'Trilha guiada · 7 lições a partir da passagem', booksList: categoryBooks.teologia }
];

export default function Categories() {
  const [active, setActive] = useState('pentateuco');
  const [progress, setProgress] = useState({});
  const [bookProgress, setBookProgress] = useState([]);
  const [lessons, setLessons] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/progress/summary')
      .then(({ data }) => {
        setProgress(data.categories || {});
        setBookProgress(data.bookProgress || []);
      })
      .catch(() => {
        setProgress({});
        setBookProgress([]);
      });

    // Trilha de lições (sprint 1): nós por unidade, com concluídas.
    api.get('/lessons')
      .then(({ data }) => setLessons(Array.isArray(data) ? data : []))
      .catch(() => setLessons([]));

    setActive('pentateuco');
  }, []);

  const categoryProgress = (cat) => {
    if (cat.id !== 'teologia') return progress[cat.id]?.percentage ?? 0;
    const catLessons = lessons.filter(l => l.category === 'teologia');
    if (!catLessons.length) return 0;
    const done = new Set((user?.lessonsCompleted || []).map(id => String(id)));
    return Math.round((catLessons.filter(l => done.has(String(l._id))).length / catLessons.length) * 100);
  };

  const handleCategoryClick = (category) => {
    setActive(prev => prev === category.id ? category.id : category.id);
  };

  const toBookChapterUrl = (bookSlug, chapter) => {
    const normalizedSlug = bookSlug.replace(/-/g, '');
    return `/bible?book=${normalizedSlug}&chapter=${chapter}`;
  };

  const { user } = useAuth(); // Fallback if API hasn't loaded

  const openBookDirectly = (bookSlug) => {
    let chapter = 1;
    
    // First try the local state from /summary, then fallback to user object
    const savedProgress = bookProgress.find(p => p.bookSlug === bookSlug) 
      || (user && user.bookProgress && user.bookProgress.find(p => p.bookSlug === bookSlug));
      
    if (savedProgress) {
      chapter = savedProgress.chapter;
    }
    
    navigate(toBookChapterUrl(bookSlug, chapter));
  };

  return (
    <div style={{ padding: '0 18px 100px' }} className="fade-in">
      <h2 style={{ fontSize: 20, fontWeight: 700, margin: '16px 0 4px' }}>
        Categorias Bíblicas
      </h2>
      <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 14px' }}>
        Escolha a categoria e abra os livros diretamente na Bíblia.
      </p>

      <div style={{
        background: 'var(--card)',
        border: '1px solid var(--border)',
        borderRadius: 14,
        padding: 12,
        marginBottom: 14
      }}>
        <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '.08em' }}>
          Início rápido
        </p>
        <button
          type="button"
          onClick={() => setActive('pentateuco')}
          style={{
            width: '100%',
            border: 'none',
            borderRadius: 10,
            background: 'var(--gradient-accent)',
            color: '#fff',
            fontWeight: 700,
            padding: '10px 12px',
            cursor: 'pointer'
          }}
        >
          Escolher livros por categoria
        </button>
      </div>

      <button
        type="button"
        onClick={() => setActive('poeticos')}
        aria-label="Abrir Livros Poéticos"
        style={{
          display: 'block', width: '100%', textAlign: 'left', fontFamily: 'inherit',
          background: 'var(--gradient-accent)', border: 'none',
          borderRadius: 16, padding: 14, marginBottom: 14, color: '#fff',
          cursor: 'pointer'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'rgba(255,255,255,.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 22, flexShrink: 0
          }}>🎵</div>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 11, margin: 0, textTransform: 'uppercase', letterSpacing: '.05em' }}>
              Continuar explorando
            </p>
            <p style={{ fontSize: 15, fontWeight: 700, margin: '2px 0 0' }}>
              Poéticos · Salmos
            </p>
          </div>
          <span style={{
            fontSize: 11, fontWeight: 700,
            background: 'rgba(255,255,255,.25)', padding: '4px 10px', borderRadius: 10
          }}>{categoryProgress(categories[2])}% lido</span>
        </div>
      </button>

      <div style={{
        background: 'var(--card)', border: '1px solid var(--border)',
        borderRadius: 14, padding: 12, marginBottom: 14
      }}>
        <p style={{ fontSize: 12, fontWeight: 700, margin: '0 0 8px' }}>
          Seu progresso por categoria
        </p>
        <div style={{
          display: 'flex', alignItems: 'flex-end', gap: 6, height: 80, padding: '0 4px'
        }}>
          {categories.map(cat => {
            const categoryProgressValue = categoryProgress(cat);
            return <div key={cat.id} style={{
              flex: 1, display: 'flex', flexDirection: 'column',
              alignItems: 'center', gap: 4
            }}>
              <div style={{
                width: '100%', background: cat.color,
                borderRadius: '4px 4px 0 0', height: `${categoryProgressValue}%`,
                minHeight: categoryProgressValue > 0 ? 4 : 2, opacity: 1
              }} />
              <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                {cat.name.slice(0, 4)}
              </span>
            </div>;
          })}
        </div>
      </div>

      <p style={{
        fontSize: 11, fontWeight: 700, color: 'var(--muted)',
        margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '.08em'
      }}>Antigo Testamento</p>

      {categories.slice(0, 4).map(cat => (
        <CategoryCard
          key={cat.id}
          category={cat}
          progress={categoryProgress(cat)}
          active={active === cat.id}
          onClick={() => handleCategoryClick(cat)}
          onBookClick={openBookDirectly}
          lessons={lessons.filter(l => l.category === cat.id)}
        />
      ))}

      <p style={{
        fontSize: 11, fontWeight: 700, color: 'var(--muted)',
        margin: '16px 0 8px', textTransform: 'uppercase', letterSpacing: '.08em'
      }}>Novo Testamento</p>

      {categories.slice(4, 7).map(cat => (
        <CategoryCard
          key={cat.id}
          category={cat}
          progress={categoryProgress(cat)}
          active={active === cat.id}
          onClick={() => handleCategoryClick(cat)}
          onBookClick={openBookDirectly}
          lessons={lessons.filter(l => l.category === cat.id)}
        />
      ))}

      <div style={{
        height: 1, background: 'linear-gradient(90deg, transparent, var(--border), transparent)',
        margin: '18px 0'
      }} />

      <p style={{
        fontSize: 11, fontWeight: 700, color: 'var(--premium-text)',
        margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '.08em'
      }}>📚 Curso Extra · Teologia</p>

      {categories.slice(7).map(cat => (
        <CategoryCard
          key={cat.id}
          category={cat}
          progress={categoryProgress(cat)}
          active={active === cat.id}
          onClick={() => handleCategoryClick(cat)}
          onBookClick={openBookDirectly}
          lessons={lessons.filter(l => l.category === cat.id)}
        />
      ))}

      <button
        type="button"
        onClick={() => navigate('/extras')}
        style={{
          width: '100%', textAlign: 'left', fontFamily: 'inherit', color: 'var(--text)',
          background: 'linear-gradient(135deg, var(--premium-soft), var(--card))',
          border: '1px solid var(--premium)', borderRadius: 14,
          padding: 12, display: 'flex', alignItems: 'center', gap: 10,
          cursor: 'pointer'
        }}
      >
        <div style={{
          width: 42, height: 42, borderRadius: 12,
          background: 'var(--premium-text)', color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 20, flexShrink: 0
        }}>🎓</div>
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>Teologia Básica</p>
          <p style={{ fontSize: 11, color: 'var(--muted)', margin: '2px 0 6px' }}>
            Doutrina a partir de João 1 · ver em Extras
          </p>
          <div style={{ height: 4, background: 'var(--premium-soft)', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${categoryProgress(categories[7])}%`, background: 'var(--premium)', borderRadius: 2 }} />
          </div>
        </div>
      </button>
    </div>
  );
}

function CategoryCard({ category, progress, active, onClick, onBookClick, lessons = [] }) {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const [completingLessonId, setCompletingLessonId] = useState(null);
  const [lessonFeedback, setLessonFeedback] = useState(null);
  const [studyLesson, setStudyLesson] = useState(null);
  const completedIds = new Set((user?.lessonsCompleted || []).map(id => String(id)));
  const sortedLessons = [...lessons].sort((a, b) => (a.unit - b.unit) || (a.order - b.order));
  const completedCount = sortedLessons.filter(l => completedIds.has(String(l._id))).length;
  const firstIncompleteIndex = sortedLessons.findIndex(l => !completedIds.has(String(l._id)));

  // Tocar no nó abre o estudo da lição; concluir é o botão explícito
  // de dentro do estudo — nunca o toque no nó.
  const handleLessonClick = (lesson, done, isNext) => {
    if (completingLessonId) return;
    if (!done && !isNext) {
      setLessonFeedback({
        type: 'error',
        message: 'Conclua a lição anterior da trilha para liberar esta.'
      });
      return;
    }
    setLessonFeedback(null);
    setStudyLesson(done ? { ...lesson, completed: true, completedToday: true } : lesson);
  };

  const handleCompleteStudyLesson = async () => {
    const lesson = studyLesson;
    if (!lesson || completingLessonId) return;
    setCompletingLessonId(String(getLessonId(lesson)));
    setLessonFeedback({ type: 'loading', message: `Concluindo “${lesson.title}”...` });

    try {
      const data = await completeLesson(api, lesson);
      updateUser({
        xp: data.newXp,
        level: data.newLevel,
        streak: data.newStreak,
        bestStreak: data.bestStreak,
        dailyLessonsCompleted: data.dailyLessonsCompleted,
        lessonsCompleted: appendCompletedLessonId(user?.lessonsCompleted, data.lessonId || getLessonId(lesson))
      });
      setLessonFeedback({
        type: 'success',
        message: data.xpEarned > 0
          ? data.repaired
            ? `Lição reparada! +${data.xpEarned} XP creditados`
            : `Lição concluída! +${data.xpEarned} XP`
          : 'Esta lição já estava concluída.'
      });
    } catch (err) {
      setLessonFeedback({ type: 'error', message: getLessonErrorMessage(err) });
    } finally {
      setCompletingLessonId(null);
    }
  };

  return (
    <div
      className="card-tap"
      style={{
        background: 'var(--card)',
        border: active ? `2px solid ${category.color}` : '1px solid var(--border)',
        borderRadius: 14, padding: 12, marginBottom: 10,
        cursor: 'pointer'
      }}
    >
      <button
        type="button"
        onClick={onClick}
        aria-expanded={active}
        aria-label={`${category.name}, ${progress}% lido`}
        style={{
          display: 'flex', alignItems: 'center', gap: 10, width: '100%',
          background: 'none', border: 'none', padding: 0, cursor: 'pointer',
          fontFamily: 'inherit', textAlign: 'left', color: 'var(--text)'
        }}
      >
        <div style={{
          width: 42, height: 42, borderRadius: 12,
          background: `color-mix(in srgb, ${category.color} 12%, transparent)`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 20, flexShrink: 0
        }}>{category.icon}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <p style={{
              fontSize: 14, fontWeight: 700, margin: 0,
              color: 'var(--text)'
            }}>{category.name}</p>
            <span style={{
              fontSize: 11, fontWeight: 700,
              background: `color-mix(in srgb, ${category.color} 12%, transparent)`, color: category.color,
              padding: '2px 7px', borderRadius: 8
            }}>{progress}%</span>
          </div>
          <p style={{
            fontSize: 11, color: 'var(--muted)', margin: '2px 0 6px'
          }}>{category.books}</p>
          <div style={{ height: 4, background: 'var(--track)', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{
              height: '100%', width: `${progress}%`,
              background: category.color, borderRadius: 2
            }} />
          </div>
        </div>
      </button>

      {active && sortedLessons.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', margin: '0 0 10px' }}>
            Trilha · {completedCount}/{sortedLessons.length} lições
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 0, overflowX: 'auto', paddingBottom: 4 }}>
            {sortedLessons.map((lesson, index) => {
              const done = completedIds.has(String(lesson._id));
              const isNext = !done && index === firstIncompleteIndex;
              const completingThis = completingLessonId === String(getLessonId(lesson));
              return (
                <div key={lesson._id} style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                  <button
                    type="button"
                    disabled={Boolean(completingLessonId)}
                    onClick={(event) => {
                      event.stopPropagation();
                      handleLessonClick(lesson, done, isNext);
                    }}
                    title={`${lesson.title} — ${lesson.reference} · +${lesson.xpReward} XP`}
                    aria-label={done
                      ? `Abrir estudo da lição concluída: ${lesson.title}`
                      : isNext
                        ? `Abrir estudo da lição: ${lesson.title}`
                        : `Lição bloqueada: ${lesson.title}`}
                    style={{
                      width: 44, height: 44, borderRadius: '50%',
                      background: done ? 'var(--accent)' : isNext ? 'var(--card)' : 'var(--bg)',
                      border: done ? '2px solid var(--accent)' : isNext ? '3px solid var(--accent2)' : '2px solid var(--border)',
                      color: done ? 'var(--on-accent)' : isNext ? 'var(--accent2-text)' : 'var(--muted)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 15, fontWeight: 800,
                      boxShadow: isNext ? '0 4px 0 rgba(217,119,6,.35)' : done ? '0 4px 0 rgba(29,90,45,.35)' : 'none',
                      cursor: completingLessonId ? 'wait' : 'pointer',
                      opacity: completingLessonId && !completingThis ? 0.6 : 1,
                      padding: 0
                    }}
                  >
                    {completingThis ? '…' : done ? '✓' : lesson.order}
                  </button>
                  {index < sortedLessons.length - 1 && (
                    <div style={{ width: 18, height: 4, background: completedIds.has(String(sortedLessons[index + 1]?._id)) || done ? 'var(--accent)' : 'var(--border)', borderRadius: 2 }} />
                  )}
                </div>
              );
            })}
          </div>
          <div style={{ height: 6, background: 'var(--track)', borderRadius: 3, overflow: 'hidden', marginTop: 8 }}>
            <div style={{ height: '100%', width: `${sortedLessons.length ? Math.round((completedCount / sortedLessons.length) * 100) : 0}%`, background: 'var(--accent)', borderRadius: 3 }} />
          </div>
          {lessonFeedback && (
            <p
              aria-live="polite"
              style={{
                fontSize: 11,
                fontWeight: 700,
                margin: '8px 0 0',
                color: lessonFeedback.type === 'error'
                  ? 'var(--danger, #dc2626)'
                  : lessonFeedback.type === 'success'
                    ? 'var(--accent)'
                    : 'var(--muted)'
              }}
            >
              {lessonFeedback.message}
            </p>
          )}
        </div>
      )}

      <LessonStudyModal
        lesson={studyLesson}
        open={Boolean(studyLesson)}
        onClose={() => setStudyLesson(null)}
        onComplete={handleCompleteStudyLesson}
        completing={Boolean(completingLessonId)}
        feedback={lessonFeedback}
        onVideoWatched={(data) => {
          if (data?.newXp != null) updateUser({ xp: data.newXp, level: data.newLevel });
        }}
      />

      {active && category.booksList && (
        <div style={{
          marginTop: 12,
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 8
        }}>
          {category.booksList.map(book => (
            <button
              key={book.slug}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onBookClick(book.slug);
              }}
              style={{
                border: '1px solid var(--border)',
                borderRadius: 12,
                background: 'linear-gradient(180deg, var(--card), var(--bg))',
                color: 'var(--text)',
                padding: '10px 8px',
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
                textAlign: 'left',
                minHeight: 44,
                boxShadow: '0 1px 0 rgba(15,23,42,0.04)'
              }}
            >
              {book.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
