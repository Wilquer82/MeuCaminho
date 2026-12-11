// Compartilhamento honesto (Ponto 5): versículo do dia, ofensiva e
// conclusão do dia. Texto só com o que a pessoa realmente fez — sem
// depoimento inventado nem promessa de resultado.

export function verseDayShareText({ text, reference } = {}) {
  const clean = String(text || '').trim();
  const ref = String(reference || '').trim();
  if (!clean) return 'Versículo do dia no Meu Caminho de Luz 📖';
  return `“${clean}”${ref ? ` — ${ref}` : ''}\nVersículo do dia no Meu Caminho de Luz 📖`;
}

export function streakShareText({ streak } = {}) {
  const days = Number(streak) || 0;
  if (days <= 0) return 'Comecei minha jornada de leitura no Meu Caminho de Luz 📖';
  return `Estou há ${days} ${days === 1 ? 'dia' : 'dias'} seguidos lendo a Bíblia no Meu Caminho de Luz 🔥📖`;
}

export function dayDoneShareText({ xpToday } = {}) {
  const xp = Number(xpToday) || 0;
  return xp > 0
    ? `Concluí meu devocional e minha lição de hoje no Meu Caminho de Luz (+${xp} XP) ✅📖`
    : 'Concluí minha leitura de hoje no Meu Caminho de Luz ✅📖';
}

// Web Share API quando existir; senão copia o texto. Retorna como foi:
// 'shared' | 'copied' | 'cancelled' | 'failed'.
export async function shareOrCopy({ title, text, url } = {}, nav = globalThis.navigator) {
  const payload = { title: title || 'Meu Caminho de Luz', text, ...(url ? { url } : {}) };
  if (nav?.share) {
    try {
      await nav.share(payload);
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
      // Cai para copiar se o share falhar por outro motivo.
    }
  }
  try {
    if (!nav?.clipboard?.writeText) return 'failed';
    await nav.clipboard.writeText(url ? `${text}\n${url}` : text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
